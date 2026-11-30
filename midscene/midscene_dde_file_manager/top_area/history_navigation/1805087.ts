/**
 * 用例 PMSID: 1805087
 * 用例标题: [t]历史导航-长面包屑的操作
 * 生成时间: 2026-07-10 16:30:00
 * 用例编写人: UT000159（游伟）
 */

describe('1805087-[t]历史导航-长面包屑的操作', () => {

  // 文件夹名固定字符串
  const fixed_string = '_1805087_test';

  const USERNAME = process.env.TEST_USERNAME;
  const CASEDIR = process.env.TESTCASE_DIR;

  const dir_levels = 10;

  const work_dir = `/home/${USERNAME}/Desktop/`;
  const test_dirs = Array.from({length: dir_levels}, (_, i) => `${i}${fixed_string}`).join("/");
  const test_dirs_path = `${work_dir}${test_dirs}`;

  beforeAll(async ({ device, agent, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();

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

  test('1805087-[t]历史导航-长面包屑的操作', async ({ device, agent, uos, system }) => {
    // 步骤 1: 打开测试文件夹
    console.log('步骤 1：打开测试文件夹');
    await system.exec(`dde-file-manager ${work_dir}0${fixed_string}`);
    await device.pressKey('Super', 'Down');
    await device.pressKey('Super', 'Up');
    await agent.aiWaitFor(`文件夹0${fixed_string}打开成功`);
    for (let i = 1; i < dir_levels; i++) {
      await agent.aiDoubleClick(`文件夹管理器窗口右侧内容区域中的${i}${fixed_string}文件夹图标`);
      await agent.aiWaitFor(`文件夹${i}${fixed_string}打开成功`);
    }

    // 步骤 2: 点击地址栏最左边的后退按钮<
    console.log('步骤 2：点击地址栏最左边的后退按钮<');
    await agent.aiTap('地址栏最左边的后退按钮<');

    // 预期 2: 跳转到目录${dir_levels-2}${fixed_string}成功
    console.log(`预期 2：跳转到目录${dir_levels-2}${fixed_string}成功`);
    await agent.aiAssert(`文件夹${dir_levels-2}${fixed_string}打开成功`);

    // 步骤 3: 点击地址栏最左边的前进按钮>
    console.log('步骤 3：点击地址栏最左边的前进按钮>');
    await agent.aiTap('地址栏最左边的前进按钮>');

    // 预期 3: 跳转到目录${dir_levels-1}${fixed_string}成功
    console.log(`预期 3：跳转到目录${dir_levels-1}${fixed_string}成功`);
    await agent.aiAssert(`文件夹${dir_levels-1}${fixed_string}打开成功`);

  }, { timeout: 600000, tags: ['1805087', 'level3', 'DITT', 'youwei', 'top area', 'history navigation', 'forward', 'backward'] });

});
