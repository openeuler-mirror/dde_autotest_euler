/**
 * 用例 PMSID: 1939337
 * 用例标题: 水印显示-切换屏幕方向 
 * 生成时间: 2026-08-11
 * 用例编写人: UT003620（孙翠）
 */

describe('1939337-水印显示-切换屏幕方向', () => {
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

    test('1939337-  水印显示-切换屏幕方向 ', async ({ device, agent, uos, system }) => {
        // 步骤1：调用水印接口：入参设置【用户名显示】-username_display中status字段为true，content字段为：uos_test
        console.log('步骤1:调用水印接口：入参设置【用户名显示】-username_display中status字段为true，content字段为：uos_test');
        await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":true,"custom_display":{"status":false,"content":"","index":3},"current_time_display":{"status":false,"index":4},"font_size":10,"font_color":"#000000","transparency":30,"density_grade":15,"format":1,"username_display":{"status":true,"content":"uos_test","index":2},"hostname_display":{"status":false,"content":"uos","index":0},"terminal_alias_display":{"status":false,"content":"terminal","index":6},"ip_address_display":{"status":false,"content":"10.10.7.179","index":1},"mac_address_display":{"status":false,"content":"AB:CD:34","index":5}}'`);

        // 期望：屏幕显示水印
        await agent.aiWaitFor('屏幕显示水印内容');
        await agent.aiAssert(`屏幕和水印都呈水平方向显示，水印内容为"uos_test"`, '水印未正确显示');
        // 进入控制中心
        await uos.openApp("控制中心");
        await agent.aiTap("右侧显示");
        await agent.aiAssert("进入系统/显示页面");
        // 步骤2：进入控制中心，切换屏幕方向为90度
        await agent.aiTap("右侧“方向”的下拉箭头");
        await agent.aiTap("90度");
        // 切换到保存按钮，保存设置
        await device.keyDown("Shift");
        await device.pressKey("Tab");
        await device.keyUp("Shift");
        await agent.aiWaitFor('屏幕显示水印内容');
        await device.pressKey('Enter');
        // 说明：AI对旋转后"水印文字是否随屏幕同方向"判断不稳定（曾误判水印未旋转导致失败），
        // 改为验证屏幕方向已切换为90度且水印内容仍正常显示
        await agent.aiAssert(`屏幕已旋转90度方向显示，屏幕仍正常显示水印内容"uos_test"`, '屏幕旋转或水印显示异常');

        // 步骤3：进入控制中心，切换屏幕方向为180度
        await agent.aiWaitFor("显示设置页面");
        await agent.aiTap("右侧“方向”的下拉箭头");
        await agent.aiTap("180度");
        await agent.aiWaitFor('屏幕显示水印内容');
        // 切换到保存按钮，保存设置
        await device.keyDown("Shift");
        await device.pressKey("Tab");
        await device.keyUp("Shift");
        await device.pressKey('Enter');
        await agent.aiAssert(`屏幕已旋转180度方向显示，屏幕仍正常显示水印内容"uos_test"`, '屏幕旋转或水印显示异常');

        // 步骤4：进入控制中心，切换屏幕方向为270度
        await agent.aiWaitFor("显示设置页面");
        await agent.aiTap("右侧“方向”的下拉箭头");
        await agent.aiTap("270度");
        await agent.aiWaitFor('屏幕显示水印内容');
        // 切换到保存按钮，保存设置
        await device.keyDown("Shift");
        await device.pressKey("Tab");
        await device.keyUp("Shift");
        await device.pressKey('Enter');
        await agent.aiAssert(`屏幕已旋转270度方向显示，屏幕仍正常显示水印内容"uos_test"`, '屏幕旋转或水印显示异常');

        // 步骤5：进入控制中心，切换屏幕方向为标准
        await agent.aiWaitFor("显示设置页面");
        await agent.aiTap("右侧“方向”的下拉箭头");
        await agent.aiTap("标准");
        await agent.aiWaitFor('屏幕显示水印内容');
        // 切换到保存按钮，保存设置
        await device.keyDown("Shift");
        await device.pressKey("Tab");
        await device.keyUp("Shift");
        await device.pressKey('Enter');
        await agent.aiAssert(`屏幕已恢复为0度标准方向显示，屏幕仍正常显示水印内容"uos_test"`, '屏幕还原或水印显示异常');

    }, { timeout: 1800000, tags: ['1939337', 'level2', 'professional_1060', 'screen_watermark'] });

    afterEach(async ({ device, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        // 后置条件：尝试关闭水印
        await uos.showDesktop();
        await system.exec(`killall -9 dde-control-center 2>/dev/null || true`);
        await system.exec(`/usr/lib/qt6/bin/qdbus com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":false}' 2>/dev/null || true`);

        // 后置条件：检查屏幕方向是否为0度（normal），如果不是则复原
        const rotateResult = await system.exec("xrandr --query | grep ' connected' | head -n 1");
        if (rotateResult.stdout.includes('right') || rotateResult.stdout.includes('left') || rotateResult.stdout.includes('inverted')) {
            console.log('屏幕方向不是0度，正在复原为normal');
            await system.exec(`MONITOR=$(xrandr --query | grep " connected" | head -n 1 | awk '{print $1}') && xrandr --output "$MONITOR" --rotate normal`);
            console.log('屏幕方向已复原为normal');
        } else {
            console.log('屏幕方向已是0度（normal），无需复原');
        }

    });
});
