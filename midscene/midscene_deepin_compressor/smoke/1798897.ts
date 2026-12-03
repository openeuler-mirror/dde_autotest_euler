/**
 * 用例 PMSID: 1798897
 * 用例标题: 不支持的压缩包格式，禁用部分功能（快捷键）
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：不支持压缩的格式 iso（delete / ctrl+o 快捷键应无效）
const FILE_A = 'f1.txt';
const ISO_NAME = 'test2.iso';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${ISO_NAME}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1798897-不支持的压缩包格式禁用部分功能-快捷键', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：用 genisoimage 造一个真实 iso 镜像
    await system.exec(`head -c 102400 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec(`cd '${TEST_HOME}/Desktop' && genisoimage -quiet -o '${ISO_NAME}' -J -r '${FILE_A}' 2>/dev/null && rm -f '${FILE_A}'`);
    await system.exec('sync');
    const chk = await system.exec(`file '${TEST_HOME}/Desktop/${ISO_NAME}' | grep -c 'ISO'`);
    if (!/^1/.test(String(chk?.stdout || '').trim())) throw new Error('前置失败：iso 造数异常（需 genisoimage）');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1798897-不支持的压缩包格式禁用部分功能-快捷键', async ({ device, uos, agent, system }) => {
    // 步骤 1: 打开一个不支持压缩的格式 iso
    console.log('===== 步骤 1: 打开 iso 文件 =====');
    await uos.openApp('归档管理器');
    await agent.aiWaitFor(`桌面上显示${ISO_NAME}的文件图标`);
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ISO_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`归档管理器打开${ISO_NAME}成功，列表显示其中的文件`);
    await agent.aiTap(`列表中的${FILE_A}`);

    // 步骤 2: 在列表界面选中文件按快捷键 delete
    console.log('===== 步骤 2: 按 delete 键校验无效 =====');
    await device.pressKey('Delete');
    // 预期 2: 按钮无效，不能删除选中文件
    await agent.aiAssert(`列表中的${FILE_A}仍然存在，未被删除`);

    // 步骤 3: 按快捷键 ctrl+o
    console.log('===== 步骤 3: 按 ctrl+o 校验无效 =====');
    // 记录按键前的可见窗口数，用于客观判断是否有新窗口（文管）弹出
    const before = await system.exec(`xdotool search --onlyvisible --name '.' 2>/dev/null | wc -l`);
    const beforeCnt = parseInt(String(before?.stdout || '0').trim(), 10) || 0;
    await device.pressKey('ctrl', 'o');
    await new Promise((r) => setTimeout(r, 3000));
    // 预期 3: 不能打开文管窗口（按键后可见窗口数不变 + 视觉复核）
    const after = await system.exec(`xdotool search --onlyvisible --name '.' 2>/dev/null | wc -l`);
    const afterCnt = parseInt(String(after?.stdout || '0').trim(), 10) || 0;
    if (afterCnt > beforeCnt) throw new Error(`断言失败：ctrl+o 后弹出了新窗口（${beforeCnt} -> ${afterCnt}），文管窗口不应打开`);
    await agent.aiAssert('界面未弹出文件管理器窗口，仍停留在归档管理器列表界面');

    // 收尾：关闭主窗口
    await agent.aiTap('窗口右上角关闭按钮:X');
  }, { timeout: 600000, tags: ['1798897', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
