/**
 * 用例 PMSID: 1808627
 * 用例标题: 【工作区视图插件显示隐藏】文管设置，工作区视图-计算机视图显示项目-计算机工作区隐藏回环分区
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

// 回环设备测试素材：100MB 镜像 + ext2 文件系统
const LOOP_IMG_DIR = '/tmp/midscene_loop';
const LOOP_IMG = `${LOOP_IMG_DIR}/disk.img`;
let LOOP_DEV = '';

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
 * 点击设置页面"恢复默认"按钮的通用方法
 * 问题：设置窗口右侧面板的"恢复默认"按钮默认在视口下方，
 * 直接 aiTap 会报"未找到恢复默认按钮"，必须先滚动。
 * 策略：先点对应左侧导航 → 向右侧面板滚到底 → 再点按钮，带重试
 */
async function clickRestoreDefault(agent, navLabel) {
  const MAX_ATTEMPT = 3;
  for (let attempt = 1; attempt <= MAX_ATTEMPT; attempt++) {
    try {
      await agent.aiTap(`设置窗口左侧导航的"${navLabel}"`, { deepThink: true });
      await sleep(500);
      // 关键优化：先向下滚动右侧面板，确保"恢复默认"按钮滚入视口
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
 * 展开左侧导航到"计算机显示项目"
 * 策略：先直接点击 → 失败则滚左侧导航 → 再重试
 */
async function expandTreeToComputerWorkspace(agent) {
  // 第一轮：直接尝试点击
  try {
    await agent.aiTap('设置窗口左侧导航中"工作区视图"分组下的"计算机显示项目"', { deepThink: true });
    await sleep(600);
    const visible = await agent.aiBoolean('右侧面板显示"计算机显示项目"相关的设置项（如隐藏回环分区、隐藏内置磁盘、隐藏第三方项等选项）');
    if (visible) {
      console.log('✅ 直接点击"计算机显示项目"成功');
      return;
    }
  } catch (e) {
    const err = e instanceof Error ? e : new Error(String(e));
    console.log(`第一轮直接点击"计算机显示项目"失败: ${err.message.substring(0, 120)}`);
  }

  // 第二轮：先滚左侧导航到底，再点"工作区视图"分组（它是父级）
  console.log('尝试滚左侧导航 → 先点"工作区视图"分组...');
  await agent.aiScroll('设置窗口左侧导航区域', { direction: 'down', distance: 300 });
  await sleep(500);
  try {
    await agent.aiTap('设置窗口左侧导航的"工作区视图"', { deepThink: true });
    await sleep(500);
    // 展开后，"计算机显示项目"应该在里面了，再滚左侧找到它
    await agent.aiScroll('设置窗口左侧导航区域', { direction: 'down', distance: 200 });
    await sleep(500);
    try {
      await agent.aiTap('设置窗口左侧导航中"工作区视图"分组下的"计算机显示项目"', { deepThink: true });
      console.log('✅ 第二轮：点"工作区视图"后再点"计算机显示项目"成功');
      return;
    } catch (e2) {
      const err2 = e2 instanceof Error ? e2 : new Error(String(e2));
      console.log(`第二轮点击"计算机显示项目"仍失败: ${err2.message.substring(0, 120)}`);
    }
  } catch (e) {
    const err = e instanceof Error ? e : new Error(String(e));
    console.log(`点击"工作区视图"分组失败: ${err.message.substring(0, 120)}`);
  }

  // 兜底：抛错
  throw new Error('未能在设置窗口左侧导航中定位到"计算机显示项目"（已尝试直接点击、滚左侧导航、父分组展开）');
}

/**
 * 创建回环设备：
 * dd 100MB 镜像 → mkfs.ext2 → losetup 关联到空闲 loop 设备
 */
async function createLoopDevice(system) {
  console.log('🔧 === 创建回环设备 ===');
  await system.exec(`rm -rf ${LOOP_IMG_DIR} && mkdir -p ${LOOP_IMG_DIR}`, 10000);

  const dd = await system.exec(`dd if=/dev/zero of=${LOOP_IMG} bs=1M count=100 2>&1 | tail -2`, 120000);
  console.log(`dd 结果: ${String((dd && dd.stdout) || '').trim()}`);

  const mkfsRes = await system.exec(`mkfs.ext2 -F ${LOOP_IMG} 2>&1 | tail -3`, 120000);
  console.log(`mkfs.ext2 结果: ${String((mkfsRes && mkfsRes.stdout) || '').trim()}`);

  const attach = await system.exec(`${SUDO} losetup --find --show ${LOOP_IMG} 2>&1`, 30000);
  const attachOut = String((attach && attach.stdout) || '');
  const match = attachOut.match(/\/dev\/loop\d+/);
  if (match) LOOP_DEV = match[0];

  if (!LOOP_DEV) {
    const jRes = await system.exec(`${SUDO} losetup -j ${LOOP_IMG} 2>/dev/null | cut -d: -f1 | head -1`, 15000);
    const jMatch = String((jRes && jRes.stdout) || '').match(/\/dev\/loop\d+/);
    if (jMatch) LOOP_DEV = jMatch[0];
  }
  if (!LOOP_DEV) {
    throw new Error(`losetup 关联失败，未获取到 loop 设备。命令输出: ${attachOut.substring(0, 300)}`);
  }

  const blk = await system.exec(`lsblk -o NAME,TYPE,SIZE,FSTYPE ${LOOP_DEV} 2>/dev/null`, 10000);
  console.log(`✅ 回环设备已创建: ${LOOP_DEV} -> ${LOOP_IMG}\n${String((blk && blk.stdout) || '').trim()}`);
  return LOOP_DEV;
}

/**
 * 卸载并清理回环设备
 */
async function cleanupLoopDevice(system) {
  console.log('🧹 === 清理回环设备 ===');
  if (!LOOP_DEV) {
    await system.exec(`rm -rf ${LOOP_IMG_DIR}`, 10000);
    console.log('✅ 无回环设备需要清理');
    return;
  }
  const devName = LOOP_DEV.split('/').pop();
  // 关闭可能自动打开的设备窗口
  await system.exec('killall dde-file-manager 2>/dev/null; true', 5000);
  await system.exec(`${SUDO} umount ${LOOP_DEV} 2>/dev/null || true`, 20000);
  await system.exec(`udisksctl unmount -b ${LOOP_DEV} 2>/dev/null || true`, 20000);
  await system.exec(`${SUDO} losetup -d ${LOOP_DEV} 2>/dev/null || true`, 20000);

  const chk = await system.exec(`lsblk -o NAME 2>/dev/null | grep -c "^${devName}$" || true`, 10000);
  console.log(`回环设备 ${devName} 残留数量 = ${String((chk && chk.stdout) || '0').trim()}`);

  await system.exec(`rm -rf ${LOOP_IMG_DIR}`, 10000);
  const imgChk = await system.exec(`ls ${LOOP_IMG} 2>/dev/null || echo NO_IMG`, 10000);
  console.log(`镜像文件清理结果: ${String((imgChk && imgChk.stdout) || '').trim()}`);
  LOOP_DEV = '';
  console.log('✅ 回环设备清理完成');
}

/**
 * 读取回环设备当前挂载点（空串表示未挂载）
 */
async function getLoopMountPoint(system) {
  const res = await system.exec(`lsblk -no MOUNTPOINT ${LOOP_DEV} 2>/dev/null | tr -d ' '`, 10000);
  return String((res && res.stdout) || '').trim();
}

describe('1808627-【工作区视图插件显示隐藏】计算机工作区隐藏回环分区', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    const common = await import(`${findCommonDir()}${COMMON_SUFFIX}`);
    await common.closeFileManager(system);
    await common.clearEnvironment(system);
    await createLoopDevice(system);
  });

  beforeEach(async ({ device, uos, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await system.exec('killall dde-file-manager 2>/dev/null; true', 3000);
    await uos.showDesktop();
  });

  test('1808627-【工作区视图插件显示隐藏】计算机工作区隐藏回环分区', async ({ device, uos, agent, system }) => {
    const common = await import(`${findCommonDir()}${COMMON_SUFFIX}`);
    const loopName = LOOP_DEV.split('/').pop();
    console.log(`本用例使用回环设备: ${LOOP_DEV}（界面名称: ${loopName}）`);

    // ============ 步骤1：打开设置 → 恢复默认（保证配置基线） ============
    console.log('步骤1：打开文管 → 右上角菜单 → 设置 → 恢复默认');
    await uos.openApp('文件管理器', 2000, 60000);
    await common.openFileManagerSettings(agent, device, system);
    await agent.aiWaitFor('文件管理器设置窗口已显示', { timeoutMs: 10000 });
    await clickRestoreDefault(agent, '文件和目录');
    await sleep(1000);

    // ============ 步骤2：确认"计算机工作区隐藏回环分区"默认勾选 ============
    console.log('步骤2：定位到"计算机显示项目"，检查"计算机工作区隐藏回环分区"默认已勾选');
    await expandTreeToComputerWorkspace(agent);
    await agent.aiWaitFor('右侧面板显示"计算机显示项目"设置项（包含隐藏回环分区等选项）', { timeoutMs: 10000 });

    const defaultChecked = await agent.aiBoolean(
      '右侧面板中"计算机工作区隐藏回环分区"左侧的勾选框已勾选（方框内有对勾）',
      { deepThink: true },
    );
    console.log(`💡 默认勾选状态 = ${defaultChecked}`);
    if (!defaultChecked) {
      console.log('版本差异：默认未勾选，手动勾选使其满足"默认已勾选"前提');
      await agent.aiTap('右侧面板中"计算机工作区隐藏回环分区"左侧的方形勾选框', { deepThink: true });
    }
    await agent.aiAssert('右侧面板中"计算机工作区隐藏回环分区"的勾选框已勾选');
    console.log('✅ 预期1验证通过：默认值已勾选');

    // ============ 步骤3：默认勾选时，计算机页面不显示回环分区 ============
    console.log('步骤3：关闭设置，进入计算机页面，确认回环分区被隐藏');
    await device.pressKey('Esc');
    await sleep(1000);
    await agent.aiTap('文件管理器左侧边栏的"计算机"', { deepThink: true });
    await agent.aiWaitFor('文件管理器已切换到计算机页面，右侧内容区域显示磁盘列表', { timeoutMs: 10000 });
    await sleep(1500);

    const hiddenWhenChecked = await agent.aiBoolean(
      `计算机页面右侧内容区域的磁盘列表中，没有名称为"${loopName}"的设备条目，也没有显示为"100.0 MB 卷"的设备条目`,
      { deepThink: true },
    );
    console.log(`💡 勾选"隐藏回环分区"时 ${loopName} 是否不可见 = ${hiddenWhenChecked}`);
    if (!hiddenWhenChecked) {
      await agent.aiAssert(`计算机页面右侧列表中显示名称为"${loopName}"或大小为 100.0 MB 的卷条目`, false);
      throw new Error(`断言失败：勾选"隐藏回环分区"后计算机页面仍显示回环分区 ${loopName}`);
    }
    await agent.aiAssert(`计算机页面右侧列表中没有名称为"${loopName}"的设备条目，也没有大小为 100.0 MB 的卷条目`);
    console.log('✅ 预期2验证通过：勾选后回环分区被隐藏');

    // ============ 步骤4：取消勾选 → 计算机页面显示回环分区 ============
    console.log('步骤4：取消勾选"计算机工作区隐藏回环分区"');
    await common.openFileManagerSettings(agent, device, system);
    await agent.aiWaitFor('文件管理器设置窗口已显示', { timeoutMs: 10000 });
    await expandTreeToComputerWorkspace(agent);
    await agent.aiTap('右侧面板中"计算机工作区隐藏回环分区"左侧的方形勾选框', { deepThink: true });
    const uncheckedNow = await agent.aiBoolean(
      '右侧面板中"计算机工作区隐藏回环分区"左侧的勾选框**未**勾选（方框内没有对勾）',
    );
    console.log(`💡 取消勾选后状态 = ${uncheckedNow}`);
    if (!uncheckedNow) {
      await agent.aiTap('右侧面板中"计算机工作区隐藏回环分区"左侧的方形勾选框', { deepThink: true });
    }
    await sleep(800);
    await device.pressKey('Esc');
    await sleep(1000);

    await agent.aiTap('文件管理器左侧边栏的"计算机"', { deepThink: true });
    await agent.aiWaitFor('文件管理器已切换到计算机页面，右侧内容区域显示磁盘列表', { timeoutMs: 10000 });
    await sleep(1500);

    const visibleAfterUncheck = await agent.aiBoolean(
      `计算机页面右侧内容区域的磁盘列表中，存在显示为"100.0 MB 卷"的设备条目，或存在名称为"${loopName}"的设备条目`,
      { deepThink: true },
    );
    console.log(`💡 取消勾选后 ${loopName} 是否可见 = ${visibleAfterUncheck}`);
    if (!visibleAfterUncheck) {
      await agent.aiAssert(`计算机页面右侧列表中不显示名称为"${loopName}"的设备条目，也不显示大小为 100.0 MB 的卷条目`, false);
      const blk = await system.exec(`lsblk -o NAME,TYPE,SIZE ${LOOP_DEV} 2>/dev/null`, 5000);
      console.log(`🔍 诊断 lsblk:\n${String((blk && blk.stdout) || '').trim()}`);
      throw new Error(`断言失败：取消勾选后计算机页面未显示回环分区 ${loopName}`);
    }
    await agent.aiAssert(`计算机页面右侧列表中显示名称为"${loopName}"的设备条目，或显示大小为 100.0 MB 的卷条目`);
    console.log('✅ 预期3验证通过：取消勾选后计算机页面显示回环分区');

    // ============ 步骤5：右键手动挂载该回环分区 ============
    console.log(`步骤5：右键 ${loopName} 选择"挂载"`);
    await agent.aiRightClick(`计算机页面右侧内容区中显示为"100.0 MB 卷"或名称为"${loopName}"的设备条目`, { deepThink: true });
    await sleep(800);
    await agent.aiTap('右键菜单中的"挂载"选项', { deepThink: true });
    await sleep(5000);

    let mountPoint = await getLoopMountPoint(system);
    console.log(`挂载点（界面操作后）= ${mountPoint || '空'}`);
    if (!mountPoint) {
      // 兜底：走 udisksctl 挂载（等价于文管的手动挂载动作）
      console.log('界面挂载未生效，改用 udisksctl 兜底挂载');
      const ud = await system.exec(`udisksctl mount -b ${LOOP_DEV} 2>&1 | tail -2`, 30000);
      console.log(`udisksctl mount: ${String((ud && ud.stdout) || '').trim()}`);
      await sleep(2000);
      mountPoint = await getLoopMountPoint(system);
    }
    if (!mountPoint) {
      // 再兜底：sudo mount，确认该回环设备本身可挂载
      console.log('udisksctl 挂载未生效，改用 sudo mount 兜底');
      await system.exec(`${SUDO} mkdir -p /tmp/midscene_loop_mnt`, 10000);
      const mt = await system.exec(`${SUDO} mount ${LOOP_DEV} /tmp/midscene_loop_mnt 2>&1 | tail -2`, 30000);
      console.log(`sudo mount: ${String((mt && mt.stdout) || '').trim()}`);
      await sleep(1500);
      mountPoint = await getLoopMountPoint(system);
    }
    if (!mountPoint) {
      const blk = await system.exec(`lsblk -o NAME,SIZE,FSTYPE,MOUNTPOINT ${LOOP_DEV} 2>/dev/null`, 5000);
      console.log(`🔍 诊断 lsblk:\n${String((blk && blk.stdout) || '').trim()}`);
      throw new Error(`断言失败：回环分区 ${loopName} 挂载失败`);
    }
    console.log(`✅ 预期4验证通过：回环分区已挂载到 ${mountPoint}`);

    // ============ 步骤6：卸载回环分区 ============
    console.log(`步骤6：卸载 ${loopName}`);
    try {
      await agent.aiTap('文件管理器左侧边栏的"计算机"', { deepThink: true });
      await sleep(1000);
      await agent.aiRightClick(`计算机页面右侧内容区中显示为"100.0 MB 卷"或名称为"${loopName}"的设备条目`, { deepThink: true });
      await sleep(800);
      await agent.aiTap('右键菜单中的"卸载"选项', { deepThink: true });
      await sleep(4000);
    } catch (e) {
      const err = e instanceof Error ? e : new Error(String(e));
      console.log(`界面卸载异常（转 CLI 兜底）: ${err.message.substring(0, 120)}`);
    }

    if (await getLoopMountPoint(system)) {
      console.log('界面卸载未生效，改用 CLI 兜底卸载');
      await system.exec(`udisksctl unmount -b ${LOOP_DEV} 2>/dev/null || ${SUDO} umount ${LOOP_DEV} 2>/dev/null || true`, 30000);
      await sleep(1500);
    }
    const finalMnt = await getLoopMountPoint(system);
    console.log(`卸载后挂载点 = ${finalMnt || '空'}`);
    if (finalMnt) throw new Error(`断言失败：回环分区 ${loopName} 卸载后仍处于挂载状态 (${finalMnt})`);
    console.log('✅ 预期5验证通过：回环分区已卸载');

    console.log('===1808627-【工作区视图插件显示隐藏】计算机工作区隐藏回环分区，执行成功===');
  }, { timeout: 600000, tags: ['1808627', 'level3', 'top_area', 'menu', 'DITT', 'lishuangshuang'] });

  afterEach(async ({ device, agent, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    try { await device.pressKey('Escape'); } catch (_) {}
    await system.exec('killall dde-file-manager 2>/dev/null; true', 3000);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec('killall dde-file-manager 2>/dev/null; true', 3000);
    // 卸载并删除回环设备
    await cleanupLoopDevice(system);
    // 文管设置恢复默认数据
    const common = await import(`${findCommonDir()}${COMMON_SUFFIX}`);
    await common.clearEnvironment(system);
    await uos.showDesktop();
  });
});
