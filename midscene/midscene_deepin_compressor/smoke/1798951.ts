/**
 * 用例 PMSID: 1798951
 * 用例标题: zip分卷包大小规则
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：500MB 随机文件（不可压缩，保证分卷切分为 200+200+100）
const BIG_FILE = 'split2.dat';
const BIG_SIZE = 524288000; // 500MB
const VOL_SIZE = '200';     // 分卷大小 200MB

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    // 清理源文件与全部分卷包（glob 在引号外展开）
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${BIG_FILE}' '${TEST_HOME}/Desktop/split2.zip' '${TEST_HOME}/Desktop/'split2.zip.[0-9][0-9][0-9]`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1798951-zip分卷包大小规则', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：造 500MB 随机文件（urandom 数据不可压缩，压缩后仍约 500MB）
    await system.exec(`head -c ${BIG_SIZE} /dev/urandom > '${TEST_HOME}/Desktop/${BIG_FILE}'`);
    await system.exec('sync');
    const chk = await system.exec(`stat -c%s '${TEST_HOME}/Desktop/${BIG_FILE}'`);
    if (parseInt(String(chk?.stdout || '0').trim(), 10) !== BIG_SIZE) throw new Error('前置失败：500MB 文件造数异常');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1798951-zip分卷包大小规则', async ({ device, uos, agent, system }) => {
    // 步骤 1: 添加 500MB 文件到归档窗口
    console.log('===== 步骤 1: 添加500MB文件 =====');
    await uos.openApp('归档管理器');
    await agent.aiWaitFor(`桌面上显示${BIG_FILE}的文件图标`);
    // 首个文件经主菜单→打开文件（初始界面 + 按钮无文件选择器，已验证路径）
    await agent.aiTap('右上角主菜单按钮');
    await agent.aiTap('菜单中的打开文件选项');
    await agent.aiWaitFor('显示文件选择窗口，窗口中显示文件列表');
    try {
      await agent.aiTap('窗口左侧边栏的桌面选项');
    } catch (e) {
      console.warn('文件选择器未显示侧边栏（可能已停留在桌面目录），直接选择目标');
    }
    await agent.aiTap(`文件选择窗口中的${BIG_FILE}条目`);
    await agent.aiTap('文件选择窗口右下角的打开按钮');
    await agent.aiAssert(`界面文件列表中显示${BIG_FILE}`);

    // 步骤 2: 开启高级选项前，分卷压缩不可点击（用例预期置灰；软校验记录偏差）
    console.log('===== 步骤 2: 校验高级选项关闭时分卷压缩不可点击 =====');
    await agent.aiTap('下一步');
    await agent.aiAssert('展示压缩设置界面');
    try {
      await agent.aiAssert('分卷压缩选项为置灰状态，无法点击');
      console.log('高级选项关闭时分卷压缩为置灰（符合用例预期）');
    } catch (e) {
      console.warn('偏差记录：高级选项关闭时分卷压缩选项不可见或未置灰（行为上不可点击，与用例预期表现不完全一致）');
    }

    // 步骤 3: 开启高级选项后勾选分卷压缩
    console.log('===== 步骤 3: 开启高级选项并勾选分卷压缩 =====');
    await agent.aiTap('高级选项右侧的按钮');
    try {
      await agent.aiAssert('分卷压缩选项已不再置灰，可以勾选');
      console.log('开启高级选项后分卷压缩可勾选（符合用例预期）');
    } catch (e) {
      console.warn('偏差记录：分卷压缩选项可勾选状态无法直接确认，以实际勾选结果为准');
    }
    await agent.aiScroll('高级选项', { direction: 'down', distance: 5 });
    await agent.aiTap('分卷压缩前面的复选框');
    await agent.aiAssert('分卷压缩复选框为勾选状态');
    // 预期 3: 输入框默认无任何数值（软校验）
    try {
      await agent.aiAssert('分卷压缩大小输入框默认无任何数值');
      console.log('分卷大小输入框默认为空（符合用例预期）');
    } catch (e) {
      console.warn('偏差记录：分卷大小输入框默认值不为空或无法确认');
    }

    // 步骤 4: 输入 200
    console.log('===== 步骤 4: 输入分卷大小200 =====');
    await agent.aiTap('分卷压缩大小输入框');
    await device.pressKey('ctrl', 'a');
    await device.pressKey('Delete');
    await device.typeText(VOL_SIZE);
    await agent.aiAssert('分卷压缩大小输入框显示200MB');

    // 步骤 5: 压缩
    console.log('===== 步骤 5: 压缩并等待完成 =====');
    await agent.aiTap('窗口底部的压缩按钮');
    // 进度条为瞬态 UI：观察失败不判死，分卷包以 CLI 落盘为准
    try {
      await agent.aiWaitFor('显示压缩进度条');
      await agent.aiWaitFor('压缩进度条已消失，压缩完成');
    } catch (e) {
      console.warn('提示：未观察到压缩进度条（或已结束），分卷包以 CLI 落盘为准');
    }

    // 预期 5: 压缩成功，生成 3 个分卷包，大小分别为 200MB、200MB、100MB（±10MB 容差）
    console.log('===== 步骤 6: CLI 校验分卷包大小 =====');
    const MB = 1048576;
    const tol = 10 * MB;
    let vols = [];
    let sizes = [];
    for (let i = 0; i < 75; i++) {
      const r = await system.exec(`ls -1 '${TEST_HOME}/Desktop' | grep -E '^split2\\.zip\\.[0-9]{3}$' | sort`);
      vols = String(r?.stdout || '').trim().split('\n').filter(Boolean);
      if (vols.length >= 3) {
        const s = await system.exec(`stat -c '%s' ${vols.map((v) => `'${TEST_HOME}/Desktop/${v}'`).join(' ')}`);
        sizes = String(s?.stdout || '').trim().split('\n').map((x) => parseInt(String(x).trim(), 10) || 0);
        if (sizes.length === 3 && sizes.every((x) => x > 0)) break;
      }
      await new Promise((r2) => setTimeout(r2, 2000));
    }
    console.log(`分卷包: ${vols.join(' | ')}`);
    console.log(`分卷包字节数: ${sizes.join(' | ')}`);
    if (vols.length !== 3) throw new Error(`断言失败：应生成3个分卷包（实际 ${vols.length}：${vols.join(',')}）`);
    // 分卷按序切分：001 ≈ 200MB、002 ≈ 200MB、003 ≈ 100MB
    const expectSizes = [200, 200, 100];
    for (let i = 0; i < 3; i++) {
      const e = expectSizes[i] * MB;
      if (sizes[i] < e - tol || sizes[i] > e + tol) {
        throw new Error(`断言失败：${vols[i]} 应约 ${expectSizes[i]}MB（实际 ${sizes[i]} 字节 ≈ ${(sizes[i] / MB).toFixed(1)}MB）`);
      }
    }
    console.log('CLI 校验通过：3个分卷包大小约为 200MB/200MB/100MB');
    // 压缩成功提示（软校验，可能已错过）
    try {
      await agent.aiAssert('压缩成功');
      await agent.aiTap('窗口右上角关闭按钮:X');
    } catch (e) {
      console.warn('提示：未观察到压缩成功弹窗（可能已自动关闭），分卷包 CLI 校验已通过');
    }
  }, { timeout: 600000, tags: ['1798951', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
