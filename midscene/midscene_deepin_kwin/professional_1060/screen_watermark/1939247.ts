/**
 * 用例 PMSID: 1939247
 * 用例标题: 【bug193491转】开启水印后键入快捷键“alt+space” 
 * 生成时间: 2026-08-13
 * 用例编写人: UT003620（孙翠）
 */

describe('1939247-【bug193491转】开启水印后键入快捷键“alt+space”', () => {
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

    test('1939247-【bug193491转】开启水印后键入快捷键“alt+space” ', async ({ device, agent, uos, system }) => {
        // 步骤1：开启水印
        console.log('步骤1:开启水印');
        await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":true,"custom_display":{"status":true,"content":"uos","index":11},"current_time_display":{"status":true,"index":2},"font_size":11,"font_color":"#ff0000","transparency":50,"density_grade":15,"format":1,"username_display":{"status":true,"content":"user","index":3},"hostname_display":{"status":true,"content":"uos1","index":4},"terminal_alias_display":{"status":true,"content":"terminal","index":5},"ip_address_display":{"status":true,"content":"10.10.7.179","index":6},"mac_address_display":{"status":true,"content":"AB:CD:34","index":7}}'`);

        const today = new Date();
        // 常用格式
        const year = today.getFullYear();      // 2026
        const month = today.getMonth() + 1;   // 8（注意：月份从0开始）
        const day = today.getDate();           // 13

        // 格式化为 YYYY-MM-DD
        const dateStr = `${year}-${('0' + month).slice(-2)}-${('0' + day).slice(-2)}`;
        // 期望：显示水印顺序正确
        await agent.aiWaitFor('屏幕显示水印内容');
        await agent.aiAssert(`屏幕显示水印，水印内容顺序为'${dateStr} user uos1 terminal 10.10.7.179 AB:CD:34 uos'`, '水印未正确显示');

        // 步骤2：键入快捷键“alt+space”，桌面不显示窗口右键菜单
        await device.keyDown("Alt");
        await device.pressKey("Space");

        await agent.aiAssert("桌面不会显示窗口的右键菜单");

    }, { timeout: 1800000, tags: ['1939247', 'level4', 'professional_1060', 'screen_watermark'] });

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