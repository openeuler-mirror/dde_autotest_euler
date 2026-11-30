/**
 * 用例 PMSID: 1977283
 * 用例标题: 主目录图标 - 右键操作-2
 * 生成时间: 2026-02-05
 * 用例编写人: UT000211(陈依)
 */

describe('1977283-主目录图标 - 右键操作-2', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await device.pressKey('Esc');
    await uos.showDesktop();
    await agent.aiWaitFor('桌面已出现');
  });

  beforeEach(async ({ device, agent, uos,system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    // 确保桌面环境干净
    await uos.showDesktop();
  });

  test('1977283-主目录图标 - 右键操作-2', async ({ device, agent, uos, system }) => {
    // 步骤 1: 复制主目录
    console.log("=== 步骤1：复制主目录 ===");
    await agent.aiRightClick("桌面的主目录图标");
    await agent.aiTap("右键菜单中的复制");
    await agent.aiRightClick("桌面空白处");
    await agent.aiTap("右键菜单中的粘贴");
    await agent.aiAssert("桌面存在两个主目录图标");
    console.log("✅ 主目录复制成功");

    // 步骤 2: 删除复制的主目录
    console.log("=== 步骤2：删除复制的主目录 ===");
    await agent.aiTap("桌面的第二个主目录图标");
    await device.pressKey('Delete');
    await agent.aiAssert("桌面只存在一个主目录图标");
    console.log("✅ 复制的主目录已删除");

    // 步骤 3: 剪切主目录
    console.log("=== 步骤3：剪切主目录 ===");
    await agent.aiRightClick("桌面的主目录图标");
    await agent.aiTap("右键菜单中的剪切");
    await agent.aiAssert("主目录图标颜色相对于计算机较浅");
    console.log("✅ 主目录已剪切");

    // 步骤 4: 验证主目录高亮
    console.log("=== 步骤4：验证主目录高亮显示 ===");
    await agent.aiRightClick("桌面空白处");
    await agent.aiTap("粘贴");
    await agent.aiAssert("图标颜色正常");
    await agent.aiAssert("桌面只存在一个主目录");

    // 步骤 5: 重命名主目录为test
    console.log("=== 步骤5：重命名主目录为test ===");
    await agent.aiRightClick("桌面的主目录图标");
    await agent.aiTap("右键菜单中的重命名");
    await device.typeText("test");
    await device.pressKey('Enter');
    await agent.aiAssert("桌面存在test目录");
    console.log("✅ 主目录重命名为test成功");

    // 步骤 6: 点击桌面空白处
    console.log("=== 步骤6：点击桌面空白处 ===");
    await agent.aiTap("桌面空白处");
    console.log("✅ 已点击桌面空白处");

    // 步骤 7: 重命名test目录为主目录
    console.log("=== 步骤7：重命名test目录为主目录 ===");
    await agent.aiRightClick("桌面的test目录");
    await agent.aiTap("右键菜单中的重命名");
    await device.typeText("主目录");
    await agent.aiTap("桌面空白处");
    await agent.aiAssert("桌面存在主目录");
    console.log("✅ test目录重命名为主目录成功");

    console.log("===1977283-主目录图标 - 右键操作-2，执行成功===");

  }, { timeout: 1000000, tags: ["1977283", "level2", "smoke", "DITT", "chenyi"] });

  afterEach(async ({ agent, uos,device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    // 清理测试产生的文件
    await uos.showDesktop();
  });
 
  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 显示桌面
    await device.pressKey('Esc');
    await uos.showDesktop();
  });
});
