/**
 * 用例 PMSID: 1939275
 * 用例标题: 水印显示-切换主题 
 * 生成时间: 2026-08-13
 * 用例编写人: UT003620（孙翠）
 */

describe('1939275-水印显示-切换主题', () => {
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

    test('1939275-水印显示-切换主题 ', async ({ device, agent, uos, system }) => {
        // 步骤1：打开水印
        console.log('步骤1：接口传入status为true，打开水印');
        await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":true,"font_size":13,"font_color":"#ff0000","font_name":"CESI黑体","font_outline":true,"transparency":0,"density_grade":13,"format":1,"rotation_angle":-30,"username_display":{"status":true,"content":"uos","index":1},"custom_display":{"content":"水印测试","index":2}}'`);

        // 期望：透明度为0，屏幕不显示水印
        await agent.aiAssert('屏幕不显示水印', '水印未正确显示');

        // 步骤2：选择主题为自动，设置透明度为50%
        await uos.openApp("控制中心");
        await agent.aiTap("左侧个性化");
        await agent.aiTap("外观的下拉箭头");
        await agent.aiTap("自动");
        await agent.aiAssert("外观成功设置为自动");
        await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":true,"font_size":13,"font_color":"#ff0000","font_name":"CESI黑体","font_outline":true,"transparency":50,"density_grade":13,"format":1,"rotation_angle":-30,"username_display":{"status":true,"content":"uos","index":1},"custom_display":{"content":"水印测试","index":2}}'`);
        await agent.aiAssert("屏幕显示水印,水印内容为'uos'");

        // 步骤3：选择主题为深色，设置透明度为100%
        await agent.aiTap("外观的下拉箭头");
        await agent.aiTap("深色");
        await agent.aiAssert("外观成功设置为深色");
        await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":true,"font_size":13,"font_color":"#ff0000","font_name":"CESI黑体","font_outline":true,"transparency":100,"density_grade":13,"format":1,"rotation_angle":-30,"username_display":{"status":true,"content":"uos","index":1},"custom_display":{"content":"水印测试","index":2}}'`);
        await agent.aiAssert("屏幕显示水印,水印内容为'uos'");

    }, { timeout: 1800000, tags: ['1939275', 'level2', 'professional_1060', 'screen_watermark'] });

    afterEach(async ({ device, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
        await agent.aiTap("外观的下拉箭头");
        await agent.aiTap("浅色");
        await agent.aiAssert("外观成功设置为浅色");
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        // 后置条件：尝试关闭水印
        await system.exec(`/usr/lib/qt6/bin/qdbus com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":false}' 2>/dev/null || true`);
        // 关闭应用
        const apps = ['dde-control-center'];
        for (const app of apps) {
            await system.exec(`killall -9 ${app} 2>/dev/null || true`);
        };
        await uos.setWindowEffect("最佳视觉");
        await uos.showDesktop();
    });
});