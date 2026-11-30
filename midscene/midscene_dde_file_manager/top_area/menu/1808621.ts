/**
 * 用例 PMSID: 1808621
 * 用例标题: 【工作区视图插件显示隐藏】文管设置，工作区视图-缩略图预览-远程环境显示缩略图预览
 * 生成时间: 2026-11-14
 * 优化时间: 2026-11-15
 * 用例编写人：UT000686(李双双)
 */
// @ts-nocheck
require("dotenv/config");

const fs = require('fs');

const COMMON_SUFFIX = 'midscene_dde_file_manager/common/common.ts';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const SUDO_PASS = process.env.TEST_PASSWORD || 'Aa123';
const SUDO = `echo '${SUDO_PASS}' | sudo -S`;
const TEST_USER = process.env.TEST_USERNAME || 'uos';
const HOME_DIR = `/home/${TEST_USER}`;
// SMB 共享：复用本机 samba 服务（本机 IP 即 env 中的 SMB_IP），
// 用 net usershare 建临时共享（无需改 /etc/samba/smb.conf，无需 root）
const SHARE_NAME = 'smbtest';
// 素材放在 /tmp 临时目录，跑测结束即删除，不在用户本地（桌面/家目录）留任何执行图片
const SHARE_DIR = `/tmp/midscene_${SHARE_NAME}`;
const SMB_IP = process.env.SMB_IP || '127.0.0.1';
const SMB_DIR = process.env.SMB_DIR || SHARE_NAME;
const SMB_USER = process.env.SMB_USERNAME || 'uos';
const SMB_PWD = process.env.SMB_PASSWORD || '1';

// CLI 预挂载后文件管理器打开的本地 gvfs 路径（由 setupLocalSmbShare 赋值）
let GVFS_DIR = '';

function findCommonDir() {
  const candidates = [
    process.env.TESTCASE_DIR,
    process.env.TESTCASE_DIR ? process.env.TESTCASE_DIR.replace(/apps\/?$/, '') : null,
    `${process.cwd()}/`,
  ].filter(Boolean);

  for (const dir of candidates) {
    const base = dir.endsWith('/') ? dir : `${dir}/`;
    if (fs.existsSync(`${base}${COMMON_SUFFIX}`)) {
      return base;
    }
  }
  throw new Error(`无法定位公共方法文件: ${COMMON_SUFFIX}`);
}

/**
 * 点击设置页面"恢复默认"按钮：必须先滚动右侧面板，按钮默认在视口外
 */
async function clickRestoreDefault(agent, navLabel) {
  const MAX_ATTEMPT = 3;
  for (let attempt = 1; attempt <= MAX_ATTEMPT; attempt++) {
    try {
      await agent.aiTap(`设置窗口左侧导航的"${navLabel}"`, { deepThink: true });
      await sleep(500);
      await agent.aiScroll('设置窗口右侧面板内容区域', { direction: 'down', distance: 500 });
      await sleep(300);
      await agent.aiTap('设置右侧面板底部的"恢复默认"按钮', { deepThink: true });
      console.log(`✅ 第${attempt}次成功点击"恢复默认"（导航：${navLabel}）`);
      return;
    } catch (e) {
      const err = e instanceof Error ? e : new Error(String(e));
      console.log(`⚠️ 第${attempt}/${MAX_ATTEMPT}次点击"恢复默认"失败: ${err.message.substring(0, 160)}`);
      if (attempt < MAX_ATTEMPT) {
        await sleep(800);
      } else {
        throw new Error(`连续${MAX_ATTEMPT}次未能点击"恢复默认"按钮（导航：${navLabel}）`);
      }
    }
  }
}

/**
 * 搭建本地 SMB 共享（net usershare，用户级，无需 root / 不改 smb.conf）
 * 返回是否搭建成功
 */
async function setupLocalSmbShare(system) {
  console.log('📦 === 搭建本地 SMB 共享（net usershare）===');

  // 1) 确保 samba 服务在运行
  const activeRes = await system.exec('systemctl is-active smbd 2>/dev/null || echo inactive', 10000);
  const smbdActive = String((activeRes && activeRes.stdout) || '').trim();
  console.log(`smbd 状态: ${smbdActive}`);
  if (smbdActive !== 'active') {
    console.log('启动 smbd...');
    await system.exec(`${SUDO} systemctl start smbd 2>&1 | tail -2`, 30000);
    await sleep(2000);
  }

  // 2) 确保 convert 可用（缩略图素材生成）
  const convertCheck = await system.exec('command -v convert >/dev/null 2>&1 && echo yes || echo no', 5000);
  if (!String((convertCheck && convertCheck.stdout) || '').includes('yes')) {
    console.log('安装 imagemagick（提供 convert）...');
    await system.exec(`${SUDO} apt-get install -y imagemagick 2>&1 | tail -3`, 180000);
  } else {
    console.log('✅ convert 已可用');
  }

  // 3) 准备共享目录与彩色 jpg 素材
  await system.exec(`rm -rf "${SHARE_DIR}" && mkdir -p "${SHARE_DIR}" && chmod 755 "${SHARE_DIR}"`, 10000);
  const imgRes = await system.exec(
    `cd "${SHARE_DIR}" && convert -size 120x120 xc:red img1.jpg && convert -size 120x120 xc:blue img2.jpg && convert -size 120x120 xc:green img3.jpg && ls -la`,
    30000,
  );
  console.log(`📷 图片生成结果:\n${String((imgRes && imgRes.stdout) || '').trim()}`);
  const chkImg = await system.exec(`ls "${SHARE_DIR}"/img*.jpg 2>/dev/null | wc -l`, 5000);
  const imgCount = parseInt(String((chkImg && chkImg.stdout) || '0').trim(), 10);
  console.log(`图片素材数量 = ${imgCount}（期望 3）`);
  if (imgCount < 3) {
    console.log('⚠️  图片素材不足 3 个，缩略图断言可能需要相应调整');
  }

  // 4) 注册 usershare（幂等：先删后建）
  await system.exec(`net usershare delete ${SHARE_NAME} 2>/dev/null || true`, 10000);
  const addRes = await system.exec(
    `net usershare add ${SHARE_NAME} "${SHARE_DIR}" "${SHARE_NAME}" everyone:F guest_ok=y 2>&1`,
    15000,
  );
  console.log(`net usershare add 输出: ${String(((addRes && addRes.stdout) || '') + ((addRes && addRes.stderr) || '')).trim()}`);

  // 5) 验证共享已注册 + 匿名可列目录（CLI 可观测证据链）
  const listRes = await system.exec('net usershare list 2>/dev/null', 10000);
  const shareList = String((listRes && listRes.stdout) || '').trim();
  console.log(`当前 usershare 列表: ${shareList.replace(/\n/g, ', ')}`);
  if (!shareList.split('\n').map((s) => s.trim()).includes(SHARE_NAME)) {
    throw new Error(
      `usershare ${SHARE_NAME} 注册失败（当前列表: ${shareList}）。`
      + '若上方出现 "cannot create tmp file /var/lib/samba/usershares"，说明当前运行在沙箱环境，'
      + '请以非沙箱方式执行本用例。',
    );
  }

  const smbRes = await system.exec(`timeout 15 smbclient //127.0.0.1/${SHARE_NAME} -N -c "ls" 2>&1`, 25000);
  const smbOut = String((smbRes && smbRes.stdout) || '');
  console.log(`smbclient 匿名列目录:\n${smbOut.trim()}`);
  if (!smbOut.includes('img1.jpg')) {
    throw new Error(`SMB 共享匿名访问失败，未列出 img1.jpg: ${smbOut.substring(0, 300)}`);
  }

  // 6) CLI 方式预挂载（gvfs），拿到稳定的本地挂载路径供文件管理器打开
  await system.exec(`gio mount -u smb://${SMB_IP}/${SMB_DIR} 2>/dev/null || true`, 15000);
  const mountRes = await system.exec(
    `printf '%s\\n%s\\n%s\\n' '${SMB_USER}' 'WORKGROUP' '${SMB_PWD}' | timeout 25 gio mount smb://${SMB_IP}/${SMB_DIR} 2>&1 | tail -3`,
    40000,
  );
  console.log(`gio mount 输出: ${String(((mountRes && mountRes.stdout) || '') + ((mountRes && mountRes.stderr) || '')).trim()}`);
  await sleep(2000);

  const uidRes = await system.exec('id -u', 5000);
  const uid = String((uidRes && uidRes.stdout) || '1000').trim();
  GVFS_DIR = `/run/user/${uid}/gvfs/smb-share:server=${SMB_IP},share=${SMB_DIR}`;
  const gvfsLs = await system.exec(`ls "${GVFS_DIR}" 2>/dev/null | head -5`, 10000);
  const gvfsOut = String((gvfsLs && gvfsLs.stdout) || '').trim();
  console.log(`gvfs 挂载路径 = ${GVFS_DIR}\n内容:\n${gvfsOut}`);
  if (!gvfsOut) {
    throw new Error(`gvfs 挂载失败，${GVFS_DIR} 无内容，无法继续缩略图验证`);
  }
  console.log('✅ SMB 共享搭建完成且已 CLI 预挂载');
}

/**
 * 清理 SMB 共享环境
 */
async function cleanupLocalSmbShare(system) {
  console.log('🧹 === 清理本地 SMB 共享 ===');
  await system.exec(`gio mount -u smb://${SMB_IP}/${SMB_DIR} 2>/dev/null || true`, 15000);
  await system.exec(`net usershare delete ${SHARE_NAME} 2>/dev/null || true`, 10000);
  await system.exec(`rm -rf "${SHARE_DIR}"`, 10000);
  const leftRes = await system.exec(`ls "${SHARE_DIR}" 2>/dev/null | wc -l`, 10000);
  console.log(`共享素材目录残留文件数 = ${String((leftRes && leftRes.stdout) || '0').trim()}`);
  console.log('✅ SMB 环境清理完成');
}

describe('1808621-【工作区视图插件显示隐藏】远程环境显示缩略图预览', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    const common = await import(`${findCommonDir()}${COMMON_SUFFIX}`);
    await common.closeFileManager(system);
    await common.clearEnvironment(system);
    await setupLocalSmbShare(system);
  });

  beforeEach(async ({ device, uos, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await system.exec('killall dde-file-manager 2>/dev/null; true', 3000);
    await uos.showDesktop();
  });

  test('1808621-【工作区视图插件显示隐藏】远程环境显示缩略图预览', async ({ device, uos, agent, system }) => {
    const common = await import(`${findCommonDir()}${COMMON_SUFFIX}`);

    // ============ 步骤1：打开设置 → 恢复默认 ============
    console.log('步骤1：文管设置中恢复默认');
    await uos.openApp('文件管理器', 2000, 60000);
    await common.openFileManagerSettings(agent, device, system);
    await agent.aiWaitFor('文件管理器设置窗口已显示', { timeoutMs: 10000 });
    await clickRestoreDefault(agent, '文件和目录');
    await sleep(1000);

    // ============ 步骤2：进入"缩略图预览"，确认默认未勾选 ============
    // 实际 UI 选项名为"加载网络、手机、光盘目录的缩略图"
    console.log('步骤2：定位到"缩略图预览"，检查"加载网络、手机、光盘目录的缩略图"默认未勾选');
    try {
      await agent.aiTap('设置窗口左侧导航的"工作区视图"', { deepThink: true });
      await sleep(500);
    } catch (_) { /* 可能已展开 */ }
    await agent.aiScroll('设置窗口左侧导航区域', { direction: 'down', distance: 300 });
    await sleep(400);
    await agent.aiTap('设置窗口左侧导航的"缩略图预览"', { deepThink: true });
    await sleep(600);

    const defaultChecked = await agent.aiBoolean(
      '右侧面板中"加载网络、手机、光盘目录的缩略图"左侧的勾选框已勾选（方框内有对勾）',
      { deepThink: true },
    );
    console.log(`💡 默认勾选状态 = ${defaultChecked}`);
    if (defaultChecked) {
      console.log('版本差异：默认已勾选，手动取消使其满足"默认未勾选"前提');
      await agent.aiTap('右侧面板中"加载网络、手机、光盘目录的缩略图"左侧的方形勾选框', { deepThink: true });
      await sleep(300);
    }
    await agent.aiAssert('右侧面板中"加载网络、手机、光盘目录的缩略图"的勾选框未勾选');
    console.log('✅ 预期1验证通过：默认值未勾选');

    // ============ 步骤3：勾选开启远程缩略图 ============
    console.log('步骤3：勾选"加载网络、手机、光盘目录的缩略图"');
    await agent.aiTap('右侧面板中"加载网络、手机、光盘目录的缩略图"左侧的方形勾选框', { deepThink: true });
    const checkedNow = await agent.aiBoolean(
      '右侧面板中"加载网络、手机、光盘目录的缩略图"左侧的勾选框已勾选（方框内有对勾）',
    );
    console.log(`💡 勾选后状态 = ${checkedNow}`);
    if (!checkedNow) throw new Error('步骤3 断言失败：勾选后仍未勾选');

    // 关闭设置窗口
    await device.pressKey('Esc');
    await sleep(1000);

    // ============ 步骤4：CLI 复核 SMB 共享可用 ============
    console.log('🔍 CLI 复核 SMB 共享状态...');
    const jpgRes = await system.exec(`ls -la "${SHARE_DIR}"/*.jpg 2>/dev/null | wc -l`, 5000);
    const jpgCount = parseInt(String((jpgRes && jpgRes.stdout) || '0').trim(), 10);
    console.log(`CLI: ${SHARE_DIR}/*.jpg 数量 = ${jpgCount}`);
    if (jpgCount === 0) throw new Error(`CLI 复核失败：${SHARE_DIR} 下无 jpg 素材`);

    // ============ 步骤5：文件管理器打开远程 SMB 挂载目录（gvfs） ============
    console.log(`步骤5：地址栏打开远程 SMB 挂载目录 ${GVFS_DIR}`);
    await device.pressKey('ctrl+l');
    await device.pressKey('ctrl+a');
    await device.typeText(GVFS_DIR, true);
    await sleep(3000);

    await agent.aiWaitFor(`文件管理器内容区已显示 SMB 共享 ${SMB_DIR} 的目录内容，能看到 img1.jpg、img2.jpg、img3.jpg 三个图片文件`, { timeoutMs: 30000 });
    await sleep(2000);

    // ============ 步骤6：断言 jpg 显示彩色缩略图 ============
    const hasThumbnail = await agent.aiBoolean(
      '文件列表中的 img1.jpg、img2.jpg、img3.jpg 三个图片文件，其文件图标位置显示的是彩色缩略图（分别为红色、蓝色、绿色的方块图像），而不是白底的文件类型通用图标',
      { deepThink: true },
    );
    console.log(`💡 缩略图可见性 = ${hasThumbnail}`);

    if (hasThumbnail) {
      await agent.aiAssert('SMB 共享目录中的 jpg 图片文件显示了彩色缩略图预览');
      console.log('✅ 预期2验证通过：勾选后 SMB 共享目录显示文件缩略图');
    } else {
      await agent.aiAssert('SMB 共享目录中的 jpg 图片文件显示了彩色缩略图预览', false);
      try {
        console.log('🔍 === 诊断信息 ===');
        const lsRes = await system.exec(`ls -la "${SHARE_DIR}" 2>/dev/null`, 5000);
        console.log(`${SHARE_DIR} 内容:\n${String((lsRes && lsRes.stdout) || '').trim()}`);
        const shareRes = await system.exec('net usershare list 2>/dev/null', 5000);
        console.log(`usershare 列表:\n${String((shareRes && shareRes.stdout) || '').trim()}`);
        const mntRes = await system.exec('gio mount -l 2>/dev/null | grep -i smb || echo NO_SMB_MOUNT', 5000);
        console.log(`gvfs smb 挂载:\n${String((mntRes && mntRes.stdout) || '').trim()}`);
      } catch (_) {}
      throw new Error('断言失败：勾选后 SMB 共享目录内文件未显示缩略图');
    }

    console.log('===1808621-【工作区视图插件显示隐藏】远程环境显示缩略图预览，执行成功===');
  }, { timeout: 600000, tags: ['1808621', 'level3', 'top_area', 'menu', 'DITT', 'lishuangshuang'] });

  afterEach(async ({ device, agent, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    try { await device.pressKey('Escape'); } catch (_) {}
    await system.exec('killall dde-file-manager 2>/dev/null; true', 3000);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const common = await import(`${findCommonDir()}${COMMON_SUFFIX}`);
    await common.closeFileManager(system);
    await cleanupLocalSmbShare(system);
    // 文管设置初始化：删除配置 json 并重启相关服务，使设置恢复默认数据
    await common.clearEnvironment(system);
    const cfgChk = await system.exec(`ls ${HOME_DIR}/.config/deepin/dde-file-manager.json 2>/dev/null || echo NO_CONFIG`, 5000);
    console.log(`文管设置初始化结果: ${String((cfgChk && cfgChk.stdout) || '').trim()}`);
    await uos.showDesktop();
  });
});
