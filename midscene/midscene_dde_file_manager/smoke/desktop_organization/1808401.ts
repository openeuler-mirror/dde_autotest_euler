/**
 * 用例 PMSID: 1808401
 * 用例标题: 勾选自动排列-取消勾选自动排列
 * 生成时间：2026-07-17
 * 用例编写人：UT006487（王薇）
 */

describe('1808401-勾选自动排列-取消勾选自动排列', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec('killall dde-file-manager', 500);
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

    console.log('4. beforeEach: 设置自动排列图标为蓝色勾选状态');
    await agent.aiTap('远离图标的空白处');
    await agent.aiRightClick('远离图标的空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('桌面设置');
    await agent.aiWaitFor('桌面设置界面已打开');
    const autoArrangeEnabled = await agent.aiQuery('自动排列图标为蓝色点亮状态');
    if (!autoArrangeEnabled) {
      await agent.aiTap('自动排列图标右侧的开关');
    }
    await agent.aiAssert('自动排列图标右侧开关为蓝色点亮状态');
    await device.pressKey('Alt+F4');
  });

  test('1808401-勾选自动排列-取消勾选自动排列', async ({ device, agent, uos, system }) => {
    console.log('===== 步骤1: 进入桌面-空白处右键-桌面设置-点击自动排列 =====');
    await agent.aiTap('远离图标的空白处');
    const iconPositionsBefore = await agent.aiQuery('从第0行,第0列开始计算,桌面所有图标的行列位置信息,约一个图标加图标下方文字的大小范围为一个单元格');
    await agent.aiRightClick('远离图标的空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('桌面设置');
    await agent.aiWaitFor('桌面设置界面已打开');
    await agent.aiTap('自动排列图标右侧的开关');
    await agent.aiAssert('自动排列图标已关闭');
    await device.pressKey('Alt+F4');
    await agent.aiWaitFor('桌面设置窗口已关闭');
    const iconPositionsAfter = await agent.aiQuery('从第0行,第0列开始计算,桌面所有图标的行列位置信息,约一个图标加图标下方文字的大小范围为一个单元格');
    await agent.aiAssert(`点击前和点击后位置一致,点击前: ${JSON.stringify(iconPositionsBefore)}, 点击后: ${JSON.stringify(iconPositionsAfter)}`);
    console.log('===== 预期1: 成功取消勾选自动排列图标，桌面图标保持原样位置不改变 =====');

    console.log('===== 步骤2: 选中任意文件拖动到任意其他空白位置 =====');
    const originalPosition = await agent.aiQuery('从第0行,第0列开始计算,获取桌面左侧服务与支持图标行列位置信息,约一个图标加图标下方文字的大小范围为一个单元格');
    await agent.aiAction('将左侧服务与支持图标拖动到桌面右半侧任意远离图标的空白位置');
    await agent.aiAssert('服务与支持图标显示在桌面右半侧位置');
    await agent.aiAssert(`从第0行,第0列开始计算,约一个图标加图标下方文字的大小范围为一个单元格,查看${JSON.stringify(originalPosition)}行列坐标处无图标`);
    console.log('===== 预期2: 被拖动文件显示在拖动后位置，原来位置显示为空白区域 =====');

    console.log('✅ 测试用例执行完成');

  }, { timeout: 1200000, tags: ['1808401', 'level2', 'smoke', 'desktop_organization', 'wangwei'] });

  afterEach(async ({ device, uos, agent, system }) => {
    console.log('5. afterEach: 每个测试后的清理');
    console.log('6. afterEach: 恢复自动排列图标成默认选项');
    await system.exec('killall dde-file-manager', 500);
    await agent.aiTap('远离图标的空白处');
    await agent.aiRightClick('远离图标的空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('桌面设置');
    await agent.aiWaitFor('桌面设置界面已打开');
    const autoArrangeEnabled = await agent.aiQuery('自动排列图标为蓝色点亮状态');
    if (autoArrangeEnabled) {
      await agent.aiTap('自动排列图标右侧的开关');
    } else {
      await agent.aiTap('自动排列图标右侧的开关');
      await agent.aiTap('自动排列图标右侧的开关');
    }
    await agent.aiAssert('自动排列图标已关闭');
    await device.pressKey('Alt+F4');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('7. afterAll: 清理测试套件');
    await system.exec('killall dde-file-manager', 500);
  });
});