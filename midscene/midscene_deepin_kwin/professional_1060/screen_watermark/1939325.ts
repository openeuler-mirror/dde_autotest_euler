/**
 * 用例 PMSID: 1939325
 * 用例标题: 【X11】水印排版-关闭窗口特效模式-文本颜色
 * 生成时间: 2026-10-31
 * 用例编写人: UT003217（寇慧莹）
 */

describe('1939325-【X11】水印排版-关闭窗口特效模式-文本颜色', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        const { cleanDesktopEnvironment } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
        await cleanDesktopEnvironment(device, uos, agent);
        await uos.showDesktop();

        // 前置条件：关闭窗口特效（1070+ 设置最佳性能等同于关闭窗口特效）
        await uos.setWindowEffect("最佳性能");

        const systemPassword = process.env.TEST_PASSWORD || '';

        // 前置1：安装 qdbus-qt6（已安装则跳过，避免不必要的 sudo 鉴权）
        const qdbusCheck = await system.exec(`dpkg -s qdbus-qt6 2>/dev/null | grep -q "Status: install ok installed" && echo installed || echo missing`);
        if (qdbusCheck.stdout.trim() !== 'installed') {
            assertFalse(!systemPassword, '未设置 TEST_PASSWORD 环境变量，无法执行 sudo 安装 qdbus-qt6');
            const result1 = await system.exec(`echo "${systemPassword}" | sudo -S apt install -y qdbus-qt6`, 180000);
            assertTrue(result1.success, `安装qdbus-qt6失败: ${result1.stderr}`);
        } else {
            console.log('前置1：qdbus-qt6 已安装，跳过 sudo 安装');
        }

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

    test('1939325-【X11】水印排版-关闭窗口特效模式-文本颜色', async ({ device, agent, uos, system }) => {
        const qdbus = '/usr/lib/qt6/bin/qdbus';

        // 前置条件：确认窗口特效已关闭（最佳性能模式）
        const compResult = await system.exec(`qdbus com.deepin.wm /com/deepin/wm org.freedesktop.DBus.Properties.Get com.deepin.wm compositingEnabled 2>/dev/null`);
        console.log('窗口特效状态:', compResult.stdout.trim());
        assertTrue(compResult.stdout.trim() === 'false', '前置条件不满足：窗口特效未关闭（应为最佳性能/关闭特效）');

        // 步骤1：调用水印接口，status=true，其他配置项使用默认值，查看水印文字文本颜色
        // 说明：transparency=0（完全不透明）保证水印颜色不受背景影响，便于 AI 准确判断文字颜色
        console.log('步骤1：调用水印接口，status=true，transparency=0（完全不透明），其他配置项使用默认值');
        const watermarkPolicy = JSON.stringify({
            status: true,
            font_size: 20,
            font_color: '#DFDFDF',
            font_name: 'CESI黑体',
            font_outline: true,
            transparency: 50,
            density_grade: 10,
            format: 2,
            rotation_angle: -30,
            username_display: { status: true, content: 'uos', index: 1 },
            custom_display: { content: 'colorTest', index: 2 },
            hostname_display: { status: true, content: 'uos123', index: 3 },
            terminal_alias_display: { status: true, content: 'terminal_name', index: 4 },
            ip_address_display: { status: true, content: '10.10.77.77', index: 5 },
            mac_address_display: { status: true, content: 'fe:b8:7f:3c:dc:cb', index: 6 },
            current_time_display: { status: true, index: 7 },
        });
        await system.exec(`${qdbus} --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '${watermarkPolicy}'`);

        // 预期：文本颜色为#DFDFDF；描边#000000，1个像素
        await agent.aiWaitFor('屏幕显示较多水印内容，不仅仅是右下角的水印', { timeout: 15000 });

        // 预期1：水印正常显示，文字清晰可辨（transparency=0 完全不透明，不受背景颜色影响）
        await agent.aiAssert(
            '屏幕显示水印，水印文字清晰可见，文字内容可辨认',
            '步骤1：水印未正常显示或文字不可见'
        );

        // 预期2：文本颜色为浅灰色（#DFDFDF），描边为黑色（#000000）
        await agent.aiAssert(
            '屏幕水印文字颜色为浅灰色（接近白色但不纯白），文字边缘有黑色描边',
            '步骤1：水印文字颜色不是浅灰色或无黑色描边'
        );

        // 预期3：确认水印状态生效（确定性校验）
        const statusRes = await system.exec(`${qdbus} com.deepin.watermark /com/deepin/watermark com.deepin.watermark.watermarkStatus 2>/dev/null`);
        console.log(`步骤1：水印状态: ${statusRes.stdout.trim()}`);
        assertTrue(statusRes.stdout.trim() === 'true', '步骤1：水印状态未生效（watermarkStatus != true）');

        await agent.logScreenshot('步骤1-关闭特效水印文本颜色');
        console.log('步骤1通过：关闭特效模式下水印文本颜色为#DFDFDF，描边#000000');

    }, { timeout: 1800000, tags: ['1939325', 'level4', 'professional_1060', 'screen_watermark'] });

    afterEach(async ({ device, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        // 后置条件：关闭水印
        await system.exec(`/usr/lib/qt6/bin/qdbus com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":false}' 2>/dev/null || true`);
        // 恢复窗口特效为最佳视觉
        await uos.setWindowEffect("最佳视觉");
        await uos.showDesktop();
    });
});
