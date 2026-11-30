/**
 * 用例 PMSID: 1808515
 * 用例标题: [016]桌面右键菜单功能检查
 * 生成时间：2026-07-16
 * 用例编写人：UT006487（王薇）
 */

describe('1808515-[016]桌面右键菜单功能检查', () => {

  let autoArrangeEnabled = false;
  let autoArrangeEnabled1 = false;
  let autoArrangeEnabled2 = false;

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec("kill -TERM $(pidof dde-file-manager)");
    await system.exec('find ~/Desktop -maxdepth 1 -type d ! -name "Desktop" ! -name "." ! -name ".." -exec rm -rf \\{\\} \\; 2>/dev/null || true');
  });

  beforeEach(async ({ device, agent, uos, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    console.log('3. beforeEach: 关闭await uos.showDesktop命令无法关闭的窗口');
    await new Promise(resolve => setTimeout(resolve, 1000));
    const hasWindow = await agent.aiQuery('桌面上有应用窗口');
    if (hasWindow) {
      await agent.aiTap('应用窗口上方空白边缘');
      await device.pressKey('Alt+F4');
    }

    console.log('4. beforeEach: 将自动排列图标修改为默认状态');
    await agent.aiTap('远离图标的空白处');
    await agent.aiRightClick('远离图标的空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('桌面设置');
    await agent.aiWaitFor('桌面设置界面已打开');
    try {
      autoArrangeEnabled = await agent.aiQuery('自动排列图标为蓝色点亮状态');
      if (autoArrangeEnabled) {
        await agent.aiTap('自动排列图标右侧的开关');
      }
    } catch (error) {
      console.log('自动排列图标已关闭');
    }
    await agent.aiAssert('自动排列图标已关闭');
    await device.pressKey('Alt+F4');
  });

  test('1808515-[016]桌面右键菜单功能检查', async ({ device, agent, uos, system }) => {
    console.log('===== 步骤1: 进入桌面-空白处右键-点击设置壁纸 =====');
    await agent.aiRightClick('远离图标的空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('设置壁纸');
    await agent.aiWaitFor('个性化壁纸界面已打开');
    await agent.aiAssert('已进入个性化壁纸界面');
    await device.pressKey('Alt+F4');
    console.log('===== 预期1: 进入个性化壁纸界面 =====');

    console.log('===== 步骤2: 进入桌面-空白处右键-点击在终端打开 =====');
    await agent.aiRightClick('远离图标的空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('在终端打开');
    await agent.aiWaitFor('终端窗口已打开');
    await agent.aiAssert('终端窗口已打开并定位在Desktop目录');
    await device.pressKey('Alt+F4');
    console.log('===== 预期2: 进入终端窗口并定位在Desktop目录 =====');

    console.log('===== 步骤3: 进入桌面-空白处右键-点击全选 =====');
    await agent.aiRightClick('远离图标的空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('全选');
    await agent.aiAssert('主目录图标选中状态');
    await agent.aiTap('桌面空白处');
    console.log('===== 预期3: 桌面图标被选中 =====');

    console.log('===== 步骤4: 进入桌面-空白处右键-点击粘贴 =====');
    await agent.aiRightClick('远离图标的空白处');
    await agent.aiWaitFor('右键菜单已显示');
    const pasteEnabled = await agent.aiQuery('粘贴按钮可点击');
    if (pasteEnabled) {
      await agent.aiTap('粘贴');
      await agent.aiWaitFor('粘贴操作完成');
      await agent.aiAssert('文件正常粘贴在桌面');
    } else {
      await agent.aiAssert('粘贴按钮灰显不可点击');
    }
    await device.pressKey('Escape');
    console.log('===== 预期4: 粘贴按钮可点击或灰显不可点击 =====');

    console.log('===== 步骤5: 进入桌面-点击空白处-右键-点击新建文件夹 =====');
   // const desktopFilesBefore = await system.exec('ls ~/Desktop');
   // const beforeList = desktopFilesBefore.stdout ? desktopFilesBefore.stdout.trim().split('\n').filter(f => f) : [];
    await agent.aiTap('远离图标的空白处');
    await agent.aiRightClick('远离图标的空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('新建文件夹');
    await agent.aiAction('成功新建文件夹，新建文件的图标显示在鼠标右键点击位置的一两个图标范围内');
    await agent.aiTap('桌面空白处');
   // const desktopFilesAfter = await system.exec('ls ~/Desktop');
   // const afterList = desktopFilesAfter.stdout ? desktopFilesAfter.stdout.trim().split('\n').filter(f => f) : [];
   // const newFolder = afterList.find(f => !beforeList.includes(f));
   // if (newFolder) {
   //   await system.exec(`rm -rf ~/Desktop/${newFolder}`);
   // }
    console.log('===== 预期5: 成功新建文件夹，新建文件的图标显示在鼠标右键点击位置的一两个图标范围内 =====');

    console.log('===== 步骤6: 进入桌面-点击空白处-右键-桌面设置-打开自动排列图标 =====');
    await agent.aiTap('远离图标的空白处');
    await agent.aiRightClick('远离图标的空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('桌面设置');
    await agent.aiWaitFor('桌面设置界面已打开');
    try {
      autoArrangeEnabled1 = await agent.aiQuery('自动排列图标为蓝色点亮状态');
      if (autoArrangeEnabled1) {
        console.log('自动排列图标已打开，无需操作');
      } else {
        console.log('自动排列图标已关闭，执行开启操作');
        await agent.aiTap('自动排列图标右侧的开关');
      }
    } catch (error) {
      console.log('自动排列图标已关闭');
      await agent.aiTap('自动排列图标右侧的开关');
    } 
    await agent.aiAssert('自动排列图标已开启');
    await device.pressKey('Alt+F4');
    await agent.aiAssert('桌面上图标依次排列');
    console.log('===== 预期6: 自动排列图标已开启，桌面文件连续排列 =====');

    console.log('===== 步骤7: 进入桌面-右侧空白处-右键-新建文件夹 =====');
    //const desktopFilesBefore7 = await system.exec('ls ~/Desktop');
    //const beforeList7 = desktopFilesBefore7.stdout ? desktopFilesBefore7.stdout.trim().split('\n').filter(f => f) : [];
    await agent.aiRightClick('远离图标的空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('新建文件夹');
    await agent.aiAssert('桌面上图标依次排列');
    await agent.aiTap('Enter');
    //const desktopFilesAfter7 = await system.exec('ls ~/Desktop');
    //const afterList7 = desktopFilesAfter7.stdout ? desktopFilesAfter7.stdout.trim().split('\n').filter(f => f) : [];
    //const newFolder7 = afterList7.find(f => !beforeList7.includes(f));
    //if (newFolder7) {
    //  await system.exec(`rm -rf ~/Desktop/${newFolder7}`);
    //}
    console.log('===== 预期7: 新功新建文件夹，桌面图标连续排列 =====');

    console.log('✅ 测试用例执行完成');

  }, { timeout: 1200000, tags: ['1808515', 'level2', 'smoke', 'desktop_organization', 'wangwei'] });

  afterEach(async ({ device, uos, agent, system }) => {
    console.log('5. afterEach: 每个测试后的清理');
    await system.exec("kill -TERM $(pidof dde-file-manager)");

    console.log('5. afterEach: 恢复自动排列图标成默认选项');
    await agent.aiTap('远离图标的空白处');
    await agent.aiRightClick('远离图标的空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('桌面设置');
    await agent.aiWaitFor('桌面设置界面已打开');
    try {
      autoArrangeEnabled2 = await agent.aiQuery('自动排列图标为蓝色点亮状态');
      if (autoArrangeEnabled2) {
        await agent.aiTap('自动排列图标右侧的开关');
      }
    } catch (error) {
      console.log('自动排列图标已关闭');
         }
    await agent.aiAssert('自动排列图标已关闭');
    await device.pressKey('Alt+F4');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('6. afterAll: 清理测试套件');
    await system.exec("kill -TERM $(pidof dde-file-manager)");
    await system.exec('find ~/Desktop -maxdepth 1 -type d ! -name "Desktop" ! -name "." ! -name ".." -exec rm -rf \\{\\} \\; 2>/dev/null || true');
  });
});