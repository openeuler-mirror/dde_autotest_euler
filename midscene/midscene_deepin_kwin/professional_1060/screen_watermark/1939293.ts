/**
 * 用例 PMSID: 1939293
 * 用例标题:   水印配置-3D特效-用户名 
 * 生成时间: 2026-08-05
 * 用例编写人: UT003620（孙翠）
 */

describe('1939293-  水印配置-3D特效-用户名', () => {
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

    test('1939293-  水印配置-3D特效-用户名 ', async ({ device, agent, uos, system }) => {
        // 步骤1：调用水印接口：入参设置【用户名显示】-username_display中status字段为true，content字段为：uos_test
        console.log('步骤1:调用水印接口：入参设置【用户名显示】-username_display中status字段为true，content字段为：uos_test');
        await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":true,"font_size":11,"transparency":50,"density_grade":5,"format":2,"rotation_angle":-30,"font_color":"#000000","font_name":"思源黑体","font_outline":false,"username_display":{"status":true,"content":"uos_test","index":2}}'`);

        // 期望：屏幕显示水印
        await agent.aiWaitFor('屏幕显示水印内容');
        await agent.aiAssert(`屏幕显示水印，水印内容为"uos_test"`, '水印未正确显示');

        // 步骤2：调用水印接口：入参设置【用户名显示】-username_display中status字段为true，content字段为：非账户用户名user
        await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":true,"font_size":11,"transparency":50,"density_grade":5,"format":2,"rotation_angle":-30,"font_color":"#000000","font_name":"思源黑体","font_outline":false,"username_display":{"status":true,"content":"uos_testaaa","index":2}}'`);
        await agent.aiWaitFor('屏幕显示水印内容');
        await agent.aiAssert(`屏幕显示水印，水印内容为"uos_testaaa"`, '水印未正确显示');

        // 步骤2：调用水印接口：入参设置【用户名显示】-username_display中status字段为true，content字段为：空
        await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":true,"font_size":11,"transparency":50,"density_grade":5,"format":2,"rotation_angle":-30,"font_color":"#000000","font_name":"思源黑体","font_outline":false,"username_display":{"status":true,"content":"","index":2}}'`);
        await agent.aiAssert(`屏幕显示水印内容为空，不包括桌面上面的试用期水印`, '水印未正确显示');

    }, { timeout: 1800000, tags: ['1939293', 'level2', 'professional_1060', 'screen_watermark'] });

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