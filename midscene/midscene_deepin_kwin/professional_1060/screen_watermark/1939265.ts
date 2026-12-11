/**
 * 用例 PMSID: 1939265
 * 用例标题: 【x11】水印置顶显示-关闭窗口特效模式-窗口切换器alt+tab 
 * 生成时间: 2026-08-04
 * 用例编写人: UT003620（孙翠）
 */

describe('1939265-【x11】水印置顶显示-关闭窗口特效模式-窗口切换器alt+tab', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        const { cleanDesktopEnvironment } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
        await cleanDesktopEnvironment(device, uos, agent);
        await uos.showDesktop();
        await uos.setWindowEffect("最佳性能");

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

    test('1939265-【x11】水印置顶显示-关闭窗口特效模式-窗口切换器alt+tab ', async ({ device, agent, uos, system }) => {
        // 步骤1：打开文管、浏览器和终端，打开水印
        console.log('步骤1：打开文管和终端');
        await uos.openApp("文件管理器");
        await uos.openApp("终端");
        await uos.openApp("浏览器");
        // 打开水印
        await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":true,"font_size":20,"font_color":"#ff0000","font_name":"CESI黑体","font_outline":true,"transparency":50,"density_grade":10,"format":1,"rotation_angle":-30,"username_display":{"status":true,"content":"uos","index":1},"custom_display":{"content":"水印测试","index":2}}'`);

        // 期望：屏幕显示水印
        await agent.aiWaitFor('屏幕显示水印内容');
        await agent.aiAssert('屏幕显示水印，包含文字"uos"', '水印未正确显示');

        // 步骤2：连续alt+tab切换窗口
        console.log("步骤2：alt+tab切换窗口，屏幕水印在顶层显示");
        await device.keyDown("Alt");
        for (let i = 0; i < 5; i++) {
            await device.pressKey('Tab');
            await new Promise(r => setTimeout(r, 500));
            await agent.aiAssert('屏幕上分布着"uos"水印文字，水印与窗口内容相互叠加', '水印未正确显示');
        };

        // 步骤3：切换到其中一个窗口释放
        await device.keyUp("Alt");
        await agent.aiAssert('屏幕上分布着"uos"水印文字，水印与窗口内容相互叠加', '水印未正确显示');
        

    }, { timeout: 1800000, tags: ['1939265', 'level4', 'professional_1060', 'screen_watermark'] });

    afterEach(async ({ device, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        // 后置条件：尝试关闭水印
        await system.exec(`/usr/lib/qt6/bin/qdbus com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":false}' 2>/dev/null || true`);
        // 清理相关进程
        const apps = ['dde-file-manager', 'deepin-terminal','browser'];
        for (const app of apps) {
            await system.exec(`killall -9 ${app} 2>/dev/null || true`);
        }
        await uos.setWindowEffect("最佳视觉");
        await uos.showDesktop();
    });
});