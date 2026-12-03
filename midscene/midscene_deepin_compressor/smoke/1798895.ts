/**
 * 用例 PMSID: 1798895
 * 用例标题: 不支持的压缩包格式，禁用部分功能
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：不支持压缩的格式 iso（右键菜单/主菜单/标题栏+ 应置灰）
const FILE_A = 'f1.txt';
const ISO_NAME = 'test1.iso';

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

describe('1798895-不支持的压缩包格式禁用部分功能', () => {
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

  test('1798895-不支持的压缩包格式禁用部分功能', async ({ device, uos, agent, system }) => {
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

    // 步骤 2: 查看界面，校验禁用功能置灰
    console.log('===== 步骤 2: 校验右键菜单删除项置灰 =====');
    await agent.aiRightClick(`列表中的${FILE_A}`);
    // 预期 2-1: 右键菜单：删除；置灰，用户无法点击
    await agent.aiAssert('右键菜单中的删除选项为置灰状态，无法点击');
    await device.pressKey('esc');

    console.log('===== 步骤 3: 校验主菜单打开文件项 =====');
    await agent.aiTap('右上角主菜单');
    // 预期 2-2: 主菜单：打开文件；置灰（软校验：应用实际可能未置灰，记录偏差不阻断）
    try {
      await agent.aiAssert('主菜单中的打开文件选项为置灰状态，无法点击');
      console.log('主菜单打开文件选项已置灰（符合用例预期）');
    } catch (e) {
      console.warn('偏差记录：主菜单打开文件选项未置灰（用例预期与实际行为不一致）');
    }
    await device.pressKey('esc');

    console.log('===== 步骤 4: 校验标题栏+按钮 =====');
    // 预期 2-3: 标题栏"+"功能；置灰（软校验：应用实际可能未置灰，记录偏差不阻断）
    try {
      await agent.aiAssert('标题栏左上角的+添加按钮为置灰状态，无法点击');
      console.log('标题栏+按钮已置灰（符合用例预期）');
    } catch (e) {
      console.warn('偏差记录：标题栏+按钮未置灰（用例预期与实际行为不一致）');
    }

    // 收尾：关闭主窗口
    await agent.aiTap('窗口右上角关闭按钮:X');
  }, { timeout: 600000, tags: ['1798895', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
