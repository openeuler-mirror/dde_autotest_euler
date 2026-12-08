/**
 * 用例 PMSID: 1818393
 * 用例标题: 【任务栏】【快捷面板】【声音】有输出设备，声音右键菜单选择取消静音
 * 生成时间: 2026-11-05 20:10:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1818393-【任务栏】【快捷面板】【声音】有输出设备，声音右键菜单选择取消静音', () => {
  const UNMUTE = `pactl set-sink-mute @DEFAULT_SINK@ 0`;
  const MUTE = `pactl set-sink-mute @DEFAULT_SINK@ 1`;
  const GET_MUTE = `pactl get-sink-mute @DEFAULT_SINK@`;

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    // 前置条件：测试机有输出设备，已静音
    await system.exec(MUTE);
    await new Promise(resolve => setTimeout(resolve, 1500));
    const mute = await system.exec(GET_MUTE);
    if (!mute.stdout.includes('是')) {
      throw new Error('前置条件失败：系统当前未处于静音状态，未满足"已静音"前置条件');
    }
    await uos.showDesktop();
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  test('1818393-【任务栏】【快捷面板】【声音】有输出设备，声音右键菜单选择取消静音', async ({ device, agent, uos, system }) => {
    // 右键快捷操作面板内的音量调节模块，并校验弹出的声音插件右键菜单（AI 右键偶发落点偏移弹错菜单，失败后重试）
    const rightClickVolumeAndCheckMenu = async (expectedText) => {
      for (let attempt = 1; attempt <= 3; attempt++) {
        if (attempt > 1) {
          console.log(`第 ${attempt} 次右键音量模块`);
          await device.pressKey('Escape');
          await new Promise(resolve => setTimeout(resolve, 800));
        }
        try {
          await agent.aiRightClick('快捷操作面板内，音量调节模块上', { deepThink: true });
          await new Promise(resolve => setTimeout(resolve, 1500));
          await agent.aiAssert(expectedText, { deepThink: true });
          return;
        } catch (e) {
          console.log(`第 ${attempt} 次右键音量模块后菜单检查失败: ${e.message.split('\n')[0]}`);
        }
      }
      throw new Error('多次右键音量模块后未弹出正确的声音插件右键菜单');
    };

    // 步骤1: 点击任务栏上声音&快捷面板组合键的任意位置，打开快捷操作面板，右键声音插件，检查右键菜单显示
    console.log('步骤1: 打开快捷操作面板，右键声音插件检查右键菜单');
    await agent.aiTap('任务栏右侧托盘区域中的声音（音量）图标', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert('快捷操作面板已打开，面板中包含音量调节模块', { deepThink: true });

    // 预期1: 右键菜单显示 取消静音 设置项
    console.log('步骤1.1: 右键快捷操作面板内的音量调节模块');
    await rightClickVolumeAndCheckMenu('声音插件右键菜单中显示"取消静音"和"声音设置"选项');

    // 步骤2: 快捷操作面板界面-右键声音插件，点击取消静音
    console.log('步骤2: 点击右键菜单中的"取消静音"');
    await agent.aiTap('声音插件右键菜单中的"取消静音"选项', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 预期2: 设置成功，音量图标从静音图标转变为小喇叭音量图标，小喇叭右侧有相应音量等级格数
    console.log('步骤3: 校验取消静音设置成功');
    const muted = await system.exec(GET_MUTE);
    if (muted.stdout.includes('是')) {
      throw new Error('点击"取消静音"后系统输出仍处于静音状态，pactl 校验失败');
    }
    await agent.aiAssert('快捷操作面板中，音量调节条左端的喇叭图标恢复为正常小喇叭音量图标，音量图标从静音图标转变为小喇叭音量图标，小喇叭右侧有相应音量等级格数', { deepThink: true });

    // 步骤3: 快捷操作面板界面-右键声音插件，检查右键菜单显示
    console.log('步骤4: 再次右键音量模块，检查右键菜单显示');
    await rightClickVolumeAndCheckMenu('声音插件右键菜单中显示"静音"和"声音设置"选项');

    // 清理：关闭右键菜单与快捷面板
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 800));
  }, { timeout: 600000, tags: ['1818393', 'level3'] });

  afterEach(async ({ device, uos, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    try {
      await system.exec(UNMUTE);
    } catch (e) {}
    await new Promise(resolve => setTimeout(resolve, 800));
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    // 恢复环境：取消静音
    try {
      await system.exec(UNMUTE);
    } catch (e) {}
    await new Promise(resolve => setTimeout(resolve, 1000));
    await uos.showDesktop();
  });
});
