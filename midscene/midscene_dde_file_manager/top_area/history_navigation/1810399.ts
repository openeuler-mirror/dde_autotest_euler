/**
 * 用例 PMSID: 1810399
 * 用例标题: 长文件名功能 - 地址栏和面包屑，复制路径
 * 生成时间: 2026-07-08 16:30:00
 * 用例编写人: UT000159（游伟）
 */

describe('1810399-长文件名功能 - 地址栏和面包屑，复制路径', () => {

  // 文件夹名固定字符串, 长度为254
  const fixed_string = '_1810399_abcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijk';

  const USERNAME = process.env.TEST_USERNAME;
  const CASEDIR = process.env.TESTCASE_DIR;

  const dir_levels = 10;

  const work_dir = `/home/${USERNAME}/Desktop/`;
  const test_dirs = Array.from({length: dir_levels}, (_, i) => `${i}${fixed_string}`).join("/");
  const test_dirs_path = `${work_dir}${test_dirs}`;

  beforeAll(async ({ device, agent, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();

    // 准备步骤: 开启长文件名功能
    console.log('准备步骤：开启长文件名功能');
    const { enableLongFileName } = await import(`${CASEDIR}midscene_dde_file_manager/common/common.ts`);
    await enableLongFileName(device, agent, system);

    // 准备步骤: 清理环境
    console.log('准备步骤：清理环境');
    const { clearEnvironment } = await import(`${CASEDIR}midscene_dde_file_manager/common/common.ts`);
    await clearEnvironment(system);

    // 准备步骤：回到桌面
    console.log('准备步骤：回到桌面');
    await uos.showDesktop();

  });

  beforeEach(async ({ device, agent, system}) => {
    console.log('2. beforeEach: 每个测试前的准备');

    // 准备步骤：删除测试文件夹以避免干扰
    console.log('准备步骤：删除测试文件夹以避免干扰');
    await system.exec(`test -d ${work_dir}0${fixed_string} && rm -rf ${work_dir}0${fixed_string} || true`);

    // 准备步骤：创建测试文件夹
    console.log('准备步骤：创建测试文件夹');
    await system.exec(`mkdir -p ${test_dirs_path}`);
  });

  afterEach(async ({ device, agent, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    // 清理步骤: 关闭终端
    console.log('清理步骤：关闭终端');
    await system.exec('killall -15 deepin-terminal');

    // 清理步骤: 关闭所有文件管理器窗口
    console.log('清理步骤：关闭所有文件管理器窗口');
    await system.exec('killall -15 dde-file-manager');

    // 清理步骤: 清理测试文件夹
    console.log('清理步骤: 清理测试文件夹');
    await system.exec(`test -d ${work_dir}0${fixed_string} && rm -rf ${work_dir}0${fixed_string} || true`);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');

    // 清理步骤: 关闭文件管理器
    console.log('清理步骤：关闭文件管理器');
    await system.exec('killall -15 dde-file-manager');
  });

  test('1810399-长文件名功能 - 地址栏和面包屑，复制路径', async ({ device, agent, uos, system }) => {
    // 步骤 1: 打开测试文件夹
    console.log('步骤 1：打开测试文件夹');
    await system.exec(`dde-file-manager ${test_dirs_path}`);
    await device.pressKey('Super', 'Down');
    await device.pressKey('Super', 'Up');
    await agent.aiWaitFor(`文件夹9${fixed_string}打开成功`);

    // 步骤 2: 复制路径
    console.log('步骤 2：复制路径');
    await device.pressKey('Ctrl', 'L');
    await device.pressKey('Ctrl', 'A');
    await agent.aiWaitFor('文件夹路径被全部选中');

    await device.pressKey('Ctrl', 'C');
    // 无法直接判断文件夹路径是否复制成功, 需粘贴后检查
    // await agent.aiWaitFor('文件夹路径复制成功');

    // 步骤 3: 打开终端
    console.log('步骤 3：打开终端');
    await device.pressKey('Alt', 'F2');
    await agent.aiWaitFor('终端打开成功');

    // 步骤 4: 粘贴路径
    console.log('步骤 4：粘贴路径');
    await device.pressKey('Ctrl', 'Shift', 'V');

    // 预期 4: 文件夹路径粘贴成功
    console.log('预期 4：文件夹路径粘贴成功');
    await agent.aiAssert(`终端中有换行显示的文件路径${test_dirs_path}`);

  }, { timeout: 600000, tags: ['1810399', 'level3', 'remote', 'DITT', 'youwei', 'long file name', 'copy path'] });

});
