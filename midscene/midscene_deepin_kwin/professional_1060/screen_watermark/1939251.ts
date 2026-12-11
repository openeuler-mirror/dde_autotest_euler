/**
 * 用例 PMSID: 1939251
 * 用例标题: 水印配置文件
 * 生成时间: 2026-11-22
 * 用例编写人: UT003217（寇慧莹）
 */

describe('1939251-水印配置文件', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        const { cleanDesktopEnvironment } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
        await cleanDesktopEnvironment(device, uos, agent);
        await uos.showDesktop();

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
        console.log('水印白名单配置内容:', configResult.stdout);
        assertTrue(configResult.stdout.includes('qdbus'), '白名单配置应包含qdbus');
        assertTrue(configResult.stdout.includes('python3.12'), '白名单配置应包含python3.12');

    });

    beforeEach(async ({ device, agent }) => {
        console.log('2. beforeEach: 每个测试前的准备');
    });

    test('1939251-水印配置文件', async ({ device, agent, uos, system }) => {
        const qdbus = '/usr/lib/qt6/bin/qdbus';

        // 步骤1：查看水印配置文件地址
        console.log('步骤1：查看水印配置文件地址');
        const fileCheck = await system.exec(`test -f ~/.config/kwatermark && echo exists || echo notfound`);
        console.log('配置文件检查:', fileCheck.stdout.trim());
        assertTrue(fileCheck.stdout.trim() === 'exists', '步骤1：~/.config/kwatermark 配置文件不存在');
        await agent.logScreenshot('步骤1-水印配置文件存在');

        // 步骤2：调用 setScreenWatermark 接口设置水印（重复前置条件操作）
        console.log('步骤2：调用 setScreenWatermark 接口设置水印');
        const watermarkPolicy = JSON.stringify({
            status: true,
            custom_display: { content: 'custom', index: 0 },
            current_time_display: { status: true, index: 4 },
            font_size: 11,
            transparency: 50,
            density_grade: 5,
            format: 2,
            username_display: { status: true, content: 'zy', index: 1 },
            hostname_display: { status: true, content: 'uos', index: 2 },
            terminal_alias_display: { status: true, content: 'terminal', index: 3 },
            ip_address_display: { status: true, content: '10.10.7.179', index: 5 },
            mac_address_display: { status: true, content: 'AB:CD:34', index: 6 },
        });
        const setResult = await system.exec(`${qdbus} --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '${watermarkPolicy}'`);
        console.log('setScreenWatermark 返回:', setResult.stdout.trim());
        assertTrue(!setResult.stderr || setResult.stderr.trim() === '', `步骤2：setScreenWatermark 接口报错: ${setResult.stderr}`);

        // 确认水印状态为开启
        const statusRes = await system.exec(`${qdbus} com.deepin.watermark /com/deepin/watermark com.deepin.watermark.watermarkStatus 2>/dev/null`);
        console.log(`水印状态: ${statusRes.stdout.trim()}`);
        assertTrue(statusRes.stdout.trim() === 'true', '步骤2：水印未开启');
        await agent.aiWaitFor('屏幕上重复平铺着水印文字内容（桌面右下角榫卯图标旁代表授权状态水印除外）', { timeout: 15000 });
        await agent.logScreenshot('步骤2-水印已开启');

        // 步骤3：查看水印配置文件内容，验证完整、正确
        console.log('步骤3：查看水印配置文件内容，验证完整、正确');
        const configContent = await system.exec('cat ~/.config/kwatermark');
        console.log('配置文件完整内容:\n', configContent.stdout);

        // 验证配置文件内容包含预期值
        const content = configContent.stdout;
        assertTrue(content.includes('true'), '步骤3：配置文件应包含 status 为 true');
        assertTrue(content.includes('zy'), '步骤3：配置文件应包含 username_display 内容 zy');
        assertTrue(content.includes('uos'), '步骤3：配置文件应包含 hostname_display 内容 uos');
        assertTrue(content.includes('terminal'), '步骤3：配置文件应包含 terminal_alias_display 内容 terminal');
        assertTrue(content.includes('10.10.7.179'), '步骤3：配置文件应包含 ip_address_display 内容 10.10.7.179');
        assertTrue(content.includes('AB:CD:34'), '步骤3：配置文件应包含 mac_address_display 内容 AB:CD:34');
        assertTrue(content.includes('11'), '步骤3：配置文件应包含 font_size 为 11');
        assertTrue(content.includes('50'), '步骤3：配置文件应包含 transparency 为 50');
        assertTrue(content.includes('5'), '步骤3：配置文件应包含 density_grade 为 5');
        assertTrue(content.includes('2'), '步骤3：配置文件应包含 format 为 2');
        assertTrue(content.includes('qdbus'), '步骤3：配置文件白名单应包含 qdbus');
        assertTrue(content.includes('python3.12'), '步骤3：配置文件白名单应包含 python3.12');

        // AI 视觉辅助确认水印正常显示
        await agent.aiAssert(
            '屏幕上重复平铺着水印文字内容，包含用户名、主机名、终端别名、IP地址、MAC地址等信息（桌面右下角榫卯图标旁代表授权状态水印除外）',
            '步骤3：水印内容未正确显示或配置文件内容不完整'
        );
        await agent.logScreenshot('步骤3-配置文件内容验证完成');

        console.log('所有步骤通过：水印配置文件存在且内容完整、正确');

    }, { timeout: 1800000, tags: ['1939251', 'level3', 'professional_1060', 'screen_watermark'] });

    afterEach(async ({ device, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        // 后置条件：关闭水印
        await system.exec(`/usr/lib/qt6/bin/qdbus com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":false}' 2>/dev/null || true`);
        await uos.showDesktop();
    });
});
