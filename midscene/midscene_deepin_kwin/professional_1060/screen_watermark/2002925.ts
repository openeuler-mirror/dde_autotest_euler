/**
 * 用例 PMSID: 2002925
 * 用例标题: 开启水印，快捷键键入super+D，预期显示桌面，水印正常显示 
 * 生成时间: 2026-08-13
 * 用例编写人: UT003620（孙翠）
 */

describe('2002925-开启水印，快捷键键入super+D，预期显示桌面，水印正常显示', () => {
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

    test('2002925-开启水印，快捷键键入super+D，预期显示桌面，水印正常显示 ', async ({ device, agent, uos, system }) => {
        // 步骤1：开启水印
        console.log('步骤1:开启水印');
        await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":true,"font_size":40,"transparency":100,"density_grade":5,"format":2,"rotation_angle":0,"font_color":"#000000","font_name":"思源黑体","font_outline":false,"username_display":{"status":false,"content":"uos_test","index":2},"hostname_display":{"status":false,"content":"uos123","index":2},"terminal_alias_display":{"status":false,"content":"uos-PC","index":2},"ip_address_display":{"status":true,"content":"10.10.7.168","index":2},"mac_address_display":{"status":false,"content":"fe:78:7f:3c:dc:cb","index":2}}'`);

        // 期望：屏幕水平显示水印
        await agent.aiWaitFor('屏幕显示水印内容');
        await agent.aiAssert("屏幕显示水印，水印内容为'10.10.7.168'，水印是水平排列", '水印未正确显示');

        // 步骤2：killall deepin-watermarkdbus
        await system.exec(`killall deepin-watermarkdbus`);
        await new Promise(resolve => setTimeout(resolve, 1000));

        // 步骤3：重新开启水印（killall终止了水印DBus服务进程，水印消失，需重新设置使其恢复）
        console.log('步骤3：killall后重新开启水印');
        await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":true,"font_size":40,"transparency":100,"density_grade":5,"format":2,"rotation_angle":0,"font_color":"#000000","font_name":"思源黑体","font_outline":false,"username_display":{"status":false,"content":"uos_test","index":2},"hostname_display":{"status":false,"content":"uos123","index":2},"terminal_alias_display":{"status":false,"content":"uos-PC","index":2},"ip_address_display":{"status":true,"content":"10.10.7.168","index":2},"mac_address_display":{"status":false,"content":"fe:78:7f:3c:dc:cb","index":2}}'`);
        await agent.aiWaitFor('屏幕显示水印内容', { timeout: 15000 });

        // 步骤4：键入super+D，桌面水印显示正常
        await device.pressKey('LeftMeta', 'd');
        await new Promise(resolve => setTimeout(resolve, 1000));
        await agent.aiWaitFor('屏幕显示水印内容', { timeout: 15000 });
        await agent.aiAssert("屏幕显示水印，水印内容为'10.10.7.168'，水印是水平排列", '水印未正确显示');
        // 回到桌面
        await device.pressKey('LeftMeta', 'd');
        await new Promise(resolve => setTimeout(resolve, 1000));
        await agent.aiAssert("显示桌面");
        await agent.aiWaitFor('屏幕显示水印内容', { timeout: 15000 });
        await agent.aiAssert("屏幕显示水印，水印内容为'10.10.7.168'，水印是水平排列", '水印未正确显示');

    }, { timeout: 1800000, tags: ['2002925', 'level3', 'professional_1060', 'screen_watermark'] });

    afterEach(async ({ device, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        // 后置条件：尝试关闭水印
        await system.exec(`/usr/lib/qt6/bin/qdbus com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":false}' 2>/dev/null || true`);
        await uos.showDesktop();
    });
});