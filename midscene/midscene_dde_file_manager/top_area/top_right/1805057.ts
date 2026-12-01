/**
 * 用例 PMSID: 1805057
 * 用例标题: 顶部右键-"总在最前"功能
 * 生成时间: 2026-10-16 16:30:00
 * 用例编写人: UT000159（游伟）
 */


describe('1805057-顶部右键-"总在最前"功能', () => {

  const USERNAME = process.env.TEST_USERNAME;
  const caseDir = process.env.TESTCASE_DIR;
  const homeDir = `/home/${USERNAME}`;

  const test_dirs = [
    [USERNAME, "主目录", homeDir],
    ['Desktop', "桌面", `${homeDir}/Desktop`],
    ['Documents', "文档", `${homeDir}/Documents`]
  ]

  async function showDesktop(device, agent, shown = true) {
    await agent.aiTap('桌面任意空白处');
    let is_shown = await agent.aiBoolean('当前窗口是桌面窗口, 应用窗口都已经最小化或者关闭');
    if (is_shown !== shown) {
      await device.pressKey('Super', 'D');
    }
    if (shown) {
      await agent.aiWaitFor('当前窗口是桌面窗口, 应用窗口都已经最小化或者关闭');
    } else {
      await agent.aiWaitFor('正常显示已打开的应用窗口');
    }
  }

  async function setAlwaysOnTop( index, system, uos, agent, device, checked = true) {
    // 断言index必须是0, 1, 2
    assertTrue(typeof(index) === "number" && 0 <= index && index <= test_dirs.length, "传入了非法的窗口序号");

    // Sub步骤 1: 显示桌面
    console.log('Sub步骤 1：显示桌面');
    await showDesktop(device, agent);

    // Sub步骤 2: 切换到test_dirs[index][2]窗口
    console.log(`Sub步骤 2: 切换到${test_dirs[index][2]}窗口`);
    await agent.aiTap(`任务栏中带有"${test_dirs[index][0]}"字样的文件管理器应用图标（对应显示"${test_dirs[index][1]}"内容的窗口）`);
    await agent.aiWaitFor(`文件管理器窗口${test_dirs[index][1]}出现`);

    // Sub步骤 3: 打开窗口菜单, 设置"总在最前"选项
    console.log('Sub步骤 3：打开窗口菜单，设置"总在最前"选项');
    await device.pressKey('Alt', 'Space');
    await agent.aiWaitFor('文件管理器顶部弹出了右键菜单，菜单中包含"总在最前"选项');
    let isChecked = await agent.aiBoolean('右键菜单中的“总在最前”选项被勾选');
    if (isChecked !== checked) {
      await agent.aiTap('右键菜单中的“总在最前”选项');
    } else {
      await device.pressKey('Escape');
    }
    await agent.aiWaitFor('右键菜单已关闭');

    // Sub步骤 4: 显示桌面
    console.log('Sub步骤 4：显示桌面');
    await showDesktop(device, agent);

    // Sub步骤 5: 显示所有窗口
    console.log('Sub步骤 5：显示所有窗口');
    await showDesktop(device, agent, false);
  }

  beforeAll(async ({ device, agent, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    // 准备步骤: 关闭任务栏合并应用图标
    console.log('准备步骤：关闭任务栏合并应用图标');
    await system.exec('dde-dconfig set -a org.deepin.dde.shell -r org.deepin.ds.dock.taskmanager -k noTaskGrouping -v true');

    // // 准备步骤: 获取并保存当前活动色, 并设置新的活动色
    // console.log('准备步骤：获取并保存当前活动色, 并设置新的活动色');
    // let result = await system.exec('dde-dconfig get -a org.deepin.dde.appearance -r org.deepin.dde.appearance -k Active_Colors');
    // active_color_bak = result.stdout.replace(/"/g, '').trim();
    // await system.exec(`dde-dconfig set -a org.deepin.dde.appearance -r org.deepin.dde.appearance -k Active_Colors -v "${active_color}"`, 1000);

    // 准备步骤: 关闭可能残留的文件管理器并回到桌面
    console.log('准备步骤：关闭可能残留的文件管理器');
    // const { closeFileManager } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    // await closeFileManager(system);
    await system.exec('killall -15 dde-file-manager || true');
    await showDesktop(device, agent);
  });

  beforeEach(async ({ device, agent, uos, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    // 准备步骤: 关闭可能残留的文件管理器
    console.log('准备步骤：关闭可能残留的文件管理器');
    await system.exec('killall -15 dde-file-manager || true');
    // await new Promise((resolve) => setTimeout(resolve, 1500));
    await agent.aiWaitFor('所有文件管理器窗口已关闭');
    // 准备步骤: 回到桌面
    console.log('准备步骤：回到桌面');
    await showDesktop(device, agent);

  });

  afterEach(async ({ device, agent, uos, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    // 清理步骤: 关闭所有文件管理器窗口
    console.log('清理步骤：关闭所有文件管理器窗口');
    await system.exec('killall -15 dde-file-manager || true');
    // await new Promise((resolve) => setTimeout(resolve, 1500));
    await agent.aiWaitFor('所有文件管理器窗口已关闭');

    // 清理步骤: 回到桌面
    console.log('清理步骤：回到桌面');
    await showDesktop(device, agent);
  });

  afterAll(async ({ device, agent, uos, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 清理步骤: 开启任务栏合并应用图标
    console.log('清理步骤：开启任务栏合并应用图标');
    await system.exec('dde-dconfig set -a org.deepin.dde.shell -r org.deepin.ds.dock.taskmanager -k noTaskGrouping -v false');

    // // 清理步骤: 恢复活动色
    // console.log('清理步骤：恢复活动色');
    // await system.exec(`dde-dconfig set -a org.deepin.dde.appearance -r org.deepin.dde.appearance -k Active_Colors -v "${active_color_bak}"`, 500);

    // 清理步骤: 关闭所有文件管理器窗口
    console.log('清理步骤：关闭所有文件管理器窗口');
    await system.exec('killall -15 dde-file-manager || true');

    // 清理步骤: 回到桌面
    console.log('清理步骤：回到桌面');
    await showDesktop(device, agent);
  });

  test('1805057-顶部右键-"总在最前"功能_两个窗口', async ({ device, agent, uos, system }) => {
    // 步骤 1: 打开文件管理器主窗口
    console.log('步骤 1：打开文件管理器主窗口');
    await system.exec(`dde-file-manager ${test_dirs[0][2]}`);
    await agent.aiWaitFor('已打开文件管理器主窗口');

    // 步骤 2: 设置文件管理器总在最前
    console.log('步骤 2：设置文件管理器总在最前');
    await setAlwaysOnTop(0, system, uos, agent, device);

    // 步骤 3: 点击文件管理器下面页面
    console.log('步骤 3：点击文件管理器下面的页面');
    await system.exec(`dde-file-manager ${test_dirs[1][2]}`);
    await agent.aiWaitFor('已打开第二个文件管理器窗口');

    // 预期 3: 当前最前面的窗口中侧边栏中的"${test_dirs[0][1]}"选项背景色为浅蓝色或者灰蓝色
    console.log(`预期 3：当前最前面的窗口中侧边栏中的"${test_dirs[0][1]}"选项背景色为浅蓝色或者灰蓝色`);
    await agent.aiAssert(`当前最前面的窗口中侧边栏中的"${test_dirs[0][1]}"选项背景色为浅蓝色或者灰蓝色`);

    // 步骤 4: 在文件管理器顶部工作栏空白处右键，去掉勾选"总在最前"
    console.log('步骤 4：在文件管理器顶部工作栏空白处右键，去掉勾选“总在最前”');
    await setAlwaysOnTop(0, system, uos, agent, device, false);

    // 步骤 5: 通过任务栏激活第二个（桌面）文件管理器窗口，使其置于最前
    console.log('步骤 5：通过任务栏激活第二个文件管理器窗口');
    await agent.aiTap(`任务栏中带有"${test_dirs[1][0]}"字样的文件管理器应用图标（对应显示“${test_dirs[1][1]}”内容的窗口）`);
    await agent.aiWaitFor('第二个文件管理器窗口已显示在所有窗口的最前面');

    // 预期 5: 原文件管理器窗口被第二个窗口遮盖
    console.log('预期 5：文件管理器被下面页面遮盖');
    await agent.aiAssert('第二个文件管理器窗口遮盖住了原文件管理器窗口');
  }, { timeout: 600000, tags: ['1805057', 'level3', 'DITT', 'youwei', 'window operation', 'always on top', 'tow windows'] });


  test('1805057-顶部右键-"总在最前"功能_多个窗口', async ({ device, agent, uos, system }) => {
    // 步骤 1: 打开3个窗口，其中2个勾选总在最前
    console.log('步骤 1：打开3个窗口，其中2个勾选总在最前');
    await system.exec('killall -15 dde-file-manager || true');
    await agent.aiWaitFor('所有文件管理器窗口已关闭');
    for (let i = 0; i < 3; i++) {
      await system.exec(`dde-file-manager ${test_dirs[i][2]}`);
      await agent.aiWaitFor(`已打开文件管理器窗口${test_dirs[i][1]}`);
    }
    await agent.aiWaitFor('桌面上打开了3个文件管理器窗口');
    // 为其中2个窗口勾选总在最前
    for (let i = 0; i < 2; i++) {
      await setAlwaysOnTop(i, system, uos, agent, device);
    }

    // 预期 1: 总在最前的2个窗口可随意切换，第三个窗口一直在最底层
    console.log('预期 1：总在最前的2个窗口可随意切换，第三个窗口一直在最底层');
    for (let i = 0; i < 2; i++) {
      await agent.aiTap(`任务栏中带有"${test_dirs[i][0]}"字样的文件管理器应用图标（对应显示"${test_dirs[i][1]}"内容的窗口）`);
      await agent.aiAssert(`当前最前面是文件管理器窗口${test_dirs[i][1]}`);
    }
    await agent.aiTap(`任务栏中带有"${test_dirs[2][0]}"字样的文件管理器应用图标（对应显示"${test_dirs[2][1]}"内容的窗口）`);
    await agent.aiAssert(`当前最前面的窗口中侧边栏中的"${test_dirs[1][1]}"选项背景色为浅蓝色或者灰蓝色`);

    // 步骤 2: 打开3个窗口，鼠标挪动到底层窗口，右键点击总在最前
    console.log('步骤 2：打开3个窗口，鼠标挪动到底层窗口，右键点击总在最前');
    await setAlwaysOnTop(2, system, uos, agent, device);

    // 预期 2: 最前面窗口变为第三个窗口
    console.log('预期 2：最前面窗口变为第三个窗口');
    await showDesktop(device, agent);
    for (let i = 0; i < test_dirs.length; i++) {
      await agent.aiTap(`任务栏中带有"${test_dirs[i][0]}"字样的文件管理器应用图标（对应显示"${test_dirs[i][1]}"内容的窗口）`);
    }
    await agent.aiAssert(`当前最前面是文件管理器窗口${test_dirs[2][1]}`);

  }, { timeout: 1200000, tags: ['1805057', 'level3', 'DITT', 'youwei', 'window operation', 'always on top', 'multiple windows'] });
});
