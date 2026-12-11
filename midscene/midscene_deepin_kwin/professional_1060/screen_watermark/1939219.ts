/**
 * 用例 PMSID: 1939219
 * 用例标题:  水印-安全保护 
 * 生成时间: 2026-08-04
 * 用例编写人: UT003620（孙翠）
 */

describe('1939219- 水印-安全保护 ', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const { cleanDesktopEnvironment } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
    await cleanDesktopEnvironment(device, uos, agent);
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");

    const password = process.env.TEST_PASSWORD;

    // 前置1：安装 qdbus-qt6
    const result1 = await system.exec(`echo "${password}" | sudo -S apt install -y qdbus-qt6`, 180000);
    assertTrue(result1.success, `安装qdbus-qt6失败: ${result1.stderr}`);

    // 前置2：修改水印白名单配置，添加 qdbus 和 python3.12
    await system.exec('mkdir -p ~/.config');
    await system.exec(`
    if [ ! -f ~/.config/kwatermark ]; then
    cat > ~/.config/kwatermark << 'EOF'
    [whitelist]
    names=kwin_x11 kwin_wayland dcmc-session dcmc-guard udcp-backup-restore
    EOF
    fi
    `);
    // 强制写入包含 qdbus 和 python3.12 的白名单
    await system.exec(`cat > ~/.config/kwatermark << 'EOF'
    [whitelist]
    names=kwin_x11 kwin_wayland dcmc-session dcmc-guard udcp-backup-restore qdbus python3.12
    EOF
    `);
    const configResult = await system.exec('cat ~/.config/kwatermark');
    console.log('水印配置内容:', configResult.stdout);
    assertTrue(configResult.stdout.includes('qdbus'), '白名单配置应包含qdbus');
    assertTrue(configResult.stdout.includes('python3.12'), '白名单配置应包含python3.12');

    // 前置3：安装 d-feet
    const result3 = await system.exec(`echo "${password}" | sudo -S apt install -y d-feet`, 180000);
    assertTrue(result3.success, `安装d-feet失败: ${result3.stderr}`);
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1939219- 水印-安全保护 ', async ({ device, agent, uos, system }) => {
    // 步骤1：通过d-feet工具开启屏幕水印
    console.log('步骤1：通过d-feet工具开启屏幕水印');
    await uos.openApp('d-feet');
    await agent.aiWaitFor('窗口显示System Bus和Session Bus 2个标签页');

    await agent.aiTap('Session Bus');
    await agent.aiAction('在左侧搜索框输入 com.deepin.watermark并点击');
    await agent.aiAction('在窗口右侧对象路径中找到并双击 /com/deepin/watermark');
    await agent.aiAction('双击Interfaces下的com.deepin.watermark');
    await agent.aiAction('找到Methods下的setScreenWatermark 方法并双击打开调用对话框');


    const openParam = String.raw`"{\"status\": true,\"custom_display\": {\"content\": \"custom\",\"index\" : 0},\"current_time_display\": {\"status\":true,\"index\" : 4},\"font_size\":11,\"transparency\":50,\"density_grade\":5,\"format\":2,\"username_display\": {\"status\": true,\"content\": \"zy\",\"index\" : 1},\"hostname_display\": {\"status\": true,\"content\": \"uos\",\"index\" : 2},\"terminal_alias_display\":{\"status\":true,\"content\":\"terminal\",\"index\" : 3},\"ip_address_display\":{\"status\":true,\"content\":\"10.10.7.179\",\"index\" : 5},\"mac_address_display\":{\"status\":true,\"content\":\"AB:CD:34\",\"index\" : 6} }"`;
    await device.typeTextWithClipboard(openParam);
    await agent.aiTap('运行按钮');

    // 期望：屏幕显示水印
    await agent.aiWaitFor('屏幕显示水印内容');
    await agent.aiAssert('屏幕显示水印，包含文字"zy"、"uos"、"terminal"、"10.10.7.179"、"AB:CD:34"以及当前时间信息', '水印未正确显示');

    // 步骤2：在终端使用qdbus命令尝试关闭水印
    console.log('步骤2：在终端使用qdbus命令尝试关闭水印');
    await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":false,"custom_display":{"content":"uos","index":1},"current_time_display":{"status":true,"index":2},"font_size":11,"transparency":50,"density_grade":15,"format":1},"username_display":{"status":true,"content":"user","index":3},"hostname_display":{"status":true,"content":"uos1","index":4},"terminal_alias_display":{"status":true,"content":"terminal","index":5},"ip_address_display":{"status":true,"content":"10.10.7.179","index":6},"mac_address_display":{"status":true,"content":"AB:CD:34","index":7}}'`);


    // 期望：不会关闭水印
    await agent.aiAssert('屏幕仍然显示水印，水印内容包含 "zy uos terminal "等文字，水印未被关闭', '水印不应被关闭，但已被关闭');

  }, { timeout: 1800000, tags: ['1939219', 'level1', 'professional_1060', 'screen_watermark'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：尝试关闭水印
    await system.exec(`/usr/lib/qt6/bin/qdbus com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":false}' 2>/dev/null || true`);
    // 清理相关进程
    const apps = ['d-feet', 'deepin-terminal'];
    for (const app of apps) {
      await system.exec(`killall -9 ${app} 2>/dev/null || true`);
    }
    await uos.showDesktop();
  });
});