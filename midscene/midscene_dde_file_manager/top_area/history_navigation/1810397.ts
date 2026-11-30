/**
 * 用例 PMSID: 1810397
 * 用例标题: 长文件名功能 - 地址栏和面包屑，新窗口打开
 * 生成时间: 2026-07-08 16:30:00
 * 用例编写人: UT000159（游伟）
 */

describe('1810397-长文件名功能 - 地址栏和面包屑，新窗口打开', () => {

  // 文件夹名固定字符串, 长度为254
  const fixed_string = '_1810397_abcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijk';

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

    // 准备步骤: 关闭任务栏合并应用图标
    console.log('准备步骤：关闭任务栏合并应用图标');
    await system.exec('dde-dconfig set -a org.deepin.dde.shell -r org.deepin.ds.dock.taskmanager -k noTaskGrouping -v true');

    // 准备步骤：创建测试文件夹
    console.log('准备步骤：创建测试文件夹');
    await system.exec(`mkdir -p ${test_dirs_path}`);
  });

  afterEach(async ({ device, agent, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    // 清理步骤: 关闭终端
    console.log('清理步骤：关闭终端');
    await system.exec('killall -15 deepin-terminal');

    // 清理步骤: 开启任务栏合并应用图标
    console.log('清理步骤：开启任务栏合并应用图标');
    await system.exec('dde-dconfig set -a org.deepin.dde.shell -r org.deepin.ds.dock.taskmanager -k noTaskGrouping -v false');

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

  test('1810397-长文件名功能 - 地址栏和面包屑，新窗口打开', async ({ device, agent, uos, system }) => {
    // 步骤 1: 打开测试文件夹
    console.log('步骤 1：打开测试文件夹');
    await system.exec(`dde-file-manager ${test_dirs_path}`);
    await device.pressKey('Super', 'Down');
    await device.pressKey('Super', 'Up');
    await agent.aiWaitFor(`文件夹${dir_levels-1}${fixed_string}打开成功`);

    // 步骤 2: 右键地址栏中以${deir_levels-1}${fixed_string.slice(0, 20)}开头的面包屑
    console.log(`步骤 2：右键地址栏中以${dir_levels-1}${fixed_string.slice(0, 20)}开头的面包屑`);
    await agent.aiRightClick(`文件管理器地址栏中以${dir_levels-1}${fixed_string.slice(0, 20)}开头的面包屑`);
    await agent.aiWaitFor('右键菜单打开成功');

    // 步骤 3: 点击右键菜单中的 在新窗口打开 按钮
    console.log('步骤 3：点击右键菜单中的 在新窗口打开 按钮');
    await agent.aiTap('右键菜单中的 在新窗口打开 按钮');

    // 预期 3: 新窗口打开成功
    console.log('预期 3：新窗口打开成功');
    await agent.aiAssert(`文件夹${dir_levels-1}${fixed_string}打开成功`);
    await agent.aiAssert('任务栏上有两个文件管理器图标')

  }, { timeout: 600000, tags: ['1810397', 'level3', 'remote', 'DITT', 'youwei', 'long file name', 'open in new window'] });

});
