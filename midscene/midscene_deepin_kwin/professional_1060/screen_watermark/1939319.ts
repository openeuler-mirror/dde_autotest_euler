/**
 * 用例 PMSID: 1939319
 * 用例标题:   水印排版-水印内容显示 
 * 生成时间: 2026-08-05
 * 用例编写人: UT003620（孙翠）
 */

describe('1939319-  水印排版-水印内容显示', () => {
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

  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1939319-  水印排版-水印内容显示 ', async ({ device, agent, uos, system }) => {
    // 步骤1：接口status为true，标识打开水印
    console.log('步骤1：接口传入status为true，打开水印');
    await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status": true,"custom_display":{"content":"custom","index":3},"current_time_display":{"status":true,"index":4},"font_size":11,"transparency":50,"density_grade":5,"format":2,"rotation_angle":-30,"font_color":"#000000","font_name":"思源黑体","font_outline":false,"username_display":{"status":true,"content":"zy","index":2},"hostname_display":{"status":true,"content":"uos","index":0},"terminal_alias_display":{"status":true,"content":"terminal","index":6},"ip_address_display":{"status":true,"content":"10.10.7.179","index": 1},"mac_address_display":{"status":true,"content":"AB:CD:34","index":5}}'`);

    // 期望：屏幕显示水印
    await agent.aiWaitFor('屏幕显示水印内容');
    
    const today = new Date();
    // 常用格式
    const year = today.getFullYear();      // 2026
    const month = today.getMonth() + 1;   // 8（注意：月份从0开始）
    const day = today.getDate();           // 6

    // 格式化为 YYYY-MM-DD
    const dateStr = `${year}-${('0' + month).slice(-2)}-${('0' + day).slice(-2)}`;
    // 说明：接口入参custom_display.content="custom"且未设status:false，水印实际包含"custom"文本，
    // 故断言期望串需包含custom（日志中AI观察到内容为"uos 10.10.7.179 zy custom 日期 AB:CD:34 terminal"）
    await agent.aiAssert(`屏幕显示水印，水印内容为"uos 10.10.7.179 zy custom ${dateStr} AB:CD:34 terminal"`, '水印未正确显示');

    // 步骤2：关闭窗口特效，设置为最佳性能，屏幕水印显示正常
    await uos.setWindowEffect("最佳性能");
    console.log("")
    await agent.aiAssert(`屏幕显示水印，水印内容为"uos 10.10.7.179 zy custom ${dateStr} AB:CD:34 terminal"`, '水印未正确显示');

  }, { timeout: 1800000, tags: ['1939319', 'level1', 'professional_1060', 'screen_watermark'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：尝试关闭水印
    await system.exec(`/usr/lib/qt6/bin/qdbus com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":false}' 2>/dev/null || true`);
    await uos.setWindowEffect("最佳视觉");
    await uos.showDesktop();
  });
});