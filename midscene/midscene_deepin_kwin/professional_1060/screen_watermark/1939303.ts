/**
 * 用例 PMSID: 1939303
 * 用例标题: 水印配置-3D特效-当前时间显示 
 * 生成时间: 2026-08-05
 * 用例编写人: UT003620（孙翠）
 */
function getTime() {
    const today = new Date();
        // 常用格式
    const year = today.getFullYear();      // 2026
    const month = today.getMonth() + 1;   // 8（注意：月份从0开始）
    const day = today.getDate();           // 6

    // 格式化为 YYYY-MM-DD
    const dateStr = `${year}-${('0' + month).slice(-2)}-${('0' + day).slice(-2)}`;
    return dateStr
}
describe('1939303-水印配置-3D特效-当前时间显示', () => {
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

    test('1939303-水印配置-3D特效-当前时间显示 ', async ({ device, agent, uos, system }) => {
        // 步骤1：调用水印接口：入参设置【当前时间显示】-current_time_display字段为true
        console.log('步骤1:调用水印接口：入参设置【当前时间显示】-current_time_display字段为true');
        await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":true,"font_size":11,"transparency":80,"density_grade":10,"format":2,"rotation_angle":-30,"font_color":"#ff0000","font_name":"思源黑体","font_outline":false,"username_display":{"status":false,"content":"uos_test","index":2},"hostname_display":{"status":false,"content":"uos123","index":2},"terminal_alias_display":{"status":false,"content":"uos-PC","index":2},"ip_address_display":{"status":false,"content":"10.10.7.168","index":2},"mac_address_display":{"status":false,"content":"fe:78:7f:3c:dc:cb","index":2},"current_time_display":{"status":true,"index":2}}'`);
        
        const dateStr_0=getTime();
        // 期望：屏幕显示水印
        await agent.aiWaitFor('屏幕显示水印内容');
        await agent.aiAssert(`屏幕显示水印，水印内容为${dateStr_0}`, '水印未正确显示');

        // 步骤2：修改系统日期，查看屏幕水印显示
        await uos.openApp("控制中心");
        await agent.aiWaitFor("显示系统常用设置界面");
        await agent.aiTap("右侧【时间和日期】");
        await agent.aiAction("关闭【自动同步配置】开关");
        await agent.aiAssert("显示【设置】按钮");

        // 设置自定义时间
        await agent.aiTap("设置按钮");
        await agent.aiAssert("出现时间设置弹框");
        await agent.aiAction("更改月的时间为上一个月，年、日、时分秒不需要更改");

        const dateStr_1=getTime();
        console.log(`上一个月日期为${dateStr_1}`);
        await agent.aiAssert(`屏幕显示水印，水印内容为${dateStr_1}`, '水印未正确显示');

        // 步骤3：修改时间后，点击开启自动同步配置，查看屏幕水印显示
        await agent.aiAction("打开【自动同步配置】开关");
        const dateStr_2=getTime();
        // await agent.aiAssert("任务栏右下角的日期显示为今天");
        await agent.aiAssert(`屏幕显示水印，水印内容为${dateStr_2}`, '水印未正确显示');

    }, { timeout: 1800000, tags: ['1939303', 'level3', 'professional_1060', 'screen_watermark'] });

    afterEach(async ({ device, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        // 后置条件：尝试关闭水印
        await system.exec(`/usr/lib/qt6/bin/qdbus com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":false}' 2>/dev/null || true`);
        const apps = ['dde-control-center'];
        await system.exec(`killall -9 dde-control-center 2>/dev/null || true`);
        await uos.showDesktop();
    });
});