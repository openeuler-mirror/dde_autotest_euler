/**
 * 用例 PMSID: 1939271
 * 用例标题: 水印透明度效果
 * 生成时间: 2026-11-07
 * 用例编写人: UT003217（寇慧莹）
 */

describe('1939271-水印透明度效果', () => {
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
        console.log('水印配置内容:', configResult.stdout);
        assertTrue(configResult.stdout.includes('qdbus'), '白名单配置应包含qdbus');
        assertTrue(configResult.stdout.includes('python3.12'), '白名单配置应包含python3.12');

    });

    beforeEach(async ({ device, agent }) => {
        console.log('2. beforeEach: 每个测试前的准备');
    });

    test('1939271-水印透明度效果', async ({ device, agent, uos, system }) => {
        const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
        const qdbus = '/usr/lib/qt6/bin/qdbus';

        // 前置条件：从系统 kwatermark 配置读取默认透明度，而不是硬编码 50
        // 说明：系统默认水印配置位于 /usr/share/os-config/.../kwatermark/kwatermark，
        // 其中 transparency=50 为系统出厂默认值。从配置中动态读取，确保真正"使用默认值"，
        // 若未来系统默认值变更，脚本自动跟随，而非写死 50 导致用例失真。
        console.log('前置条件：读取系统默认透明度');
        const configFind = await system.exec(`find /usr/share/os-config -name "kwatermark" -type f 2>/dev/null | head -1`);
        const configFile = configFind.stdout.trim();
        assertTrue(!!configFile, '未找到系统 kwatermark 配置文件');
        const transRes = await system.exec(`grep "^transparency=" "${configFile}" | cut -d= -f2`);
        const defaultTransparency = parseInt(transRes.stdout.trim());
        console.log(`系统默认透明度: ${defaultTransparency}`);
        assertTrue(!isNaN(defaultTransparency), `读取系统默认透明度失败: ${transRes.stdout}`);
        // 断言系统默认透明度为 50，与用例预期一致
        assertTrue(
            defaultTransparency === 50,
            `系统默认透明度应为50，实际为${defaultTransparency}，用例预期可能已变更`
        );

        // 前置条件：打开水印，开启透明度，使用系统默认值，字体颜色为黑色
        console.log(`前置条件：打开水印，透明度=${defaultTransparency}（系统默认值），字体颜色黑色`);
        const watermarkPolicy = JSON.stringify({
            status: true,
            font_size: 20,
            font_color: '#000000',
            font_name: 'CESI黑体',
            font_outline: true,
            transparency: defaultTransparency,
            density_grade: 10,
            format: 1,
            rotation_angle: -30,
            username_display: { status: true, content: 'uos', index: 1 },
            custom_display: { content: 'transparencyTest', index: 2 },
        });
        await system.exec(`${qdbus} --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '${watermarkPolicy}'`);
        await agent.aiWaitFor('屏幕显示水印内容（不包括桌面右下角榫卯图标旁边的授权水印）', { timeout: 15000 });

        // 工具函数：轮询 compositingEnabled 直到达到预期值，替代固定 sleep 硬等待
        const waitForComposite = async (expected, label, timeout = 10000) => {
            const deadline = Date.now() + timeout;
            while (Date.now() < deadline) {
                const res = await system.exec(`qdbus com.deepin.wm /com/deepin/wm org.freedesktop.DBus.Properties.Get com.deepin.wm compositingEnabled 2>/dev/null`);
                const actual = res.stdout.trim();
                console.log(`[waitForComposite] ${label}: 期望=${expected}, 实际=${actual}`);
                if (actual === expected) return;
                await sleep(300);
            }
            throw new Error(`[waitForComposite] ${label}: 等待超时，compositingEnabled 未变为 ${expected}`);
        };

        // 步骤1：打开窗口特效，水印文字显示半透明，透明度为50%
        console.log('步骤1：打开窗口特效，验证水印文字显示半透明');
        await uos.setWindowEffect("最佳视觉");
        await waitForComposite('true', '步骤1-打开窗口特效');

        // 确认窗口特效已开启（确定性校验）
        const compResult = await system.exec(`qdbus com.deepin.wm /com/deepin/wm org.freedesktop.DBus.Properties.Get com.deepin.wm compositingEnabled 2>/dev/null`);
        console.log('步骤1：窗口特效状态:', compResult.stdout.trim());
        assertTrue(compResult.stdout.trim() === 'true', '步骤1：窗口特效未开启');

        await agent.aiWaitFor('屏幕显示水印内容（不包括桌面右下角榫卯图标旁边的授权水印）', { timeout: 15000 });

        // 确认水印状态生效
        const statusRes1 = await system.exec(`${qdbus} com.deepin.watermark /com/deepin/watermark com.deepin.watermark.watermarkStatus 2>/dev/null`);
        console.log(`步骤1：水印状态: ${statusRes1.stdout.trim()}`);
        assertTrue(statusRes1.stdout.trim() === 'true', '步骤1：水印状态未生效（watermarkStatus != true）');

        // 预期：水印文字显示半透明，透明度为50%（窗口特效开启时透明度参数生效）
        await agent.aiAssert(
            '屏幕显示水印文字（不包括桌面右下角榫卯图标旁边的授权水印），水印文字内容包含"uos"和"transparencyTest"，水印文字颜色为黑色，水印文字呈现半透明效果，可以透过水印文字隐约看到后面的桌面背景，文字不是完全实心不透明的状态',
            '步骤1：水印文字未显示半透明效果'
        );
        await agent.logScreenshot('步骤1-打开窗口特效水印半透明显示');
        console.log('步骤1通过：打开窗口特效下水印文字显示半透明，透明度为50%');

        // 步骤2：关闭窗口特效，设置透明度为100，预期关闭特效模式不支持透明度设置，仅显示水印文字，避免产生黑块
        console.log('步骤2：关闭窗口特效，设置透明度为100，验证仅显示水印文字不产生黑块');
        await uos.setWindowEffect("最佳性能");
        await waitForComposite('false', '步骤2-关闭窗口特效');

        // 确认窗口特效已关闭（确定性校验）
        const compResult2 = await system.exec(`qdbus com.deepin.wm /com/deepin/wm org.freedesktop.DBus.Properties.Get com.deepin.wm compositingEnabled 2>/dev/null`);
        console.log('步骤2：窗口特效状态:', compResult2.stdout.trim());
        assertTrue(compResult2.stdout.trim() === 'false', '步骤2：窗口特效未关闭');

        // 关闭特效后，将透明度设置为100，验证关闭特效模式不支持透明度设置
        // 说明：黑色字体 + transparency=100，若透明度生效会产生纯黑块；
        // 正确行为是关闭特效模式不支持透明度，仅显示黑色水印文字，不产生黑块
        console.log('步骤2：调用水印接口，设置透明度为100');
        const watermarkPolicyFullOpaque = JSON.stringify({
            status: true,
            font_size: 20,
            font_color: '#000000',
            font_name: 'CESI黑体',
            font_outline: true,
            transparency: 100,
            density_grade: 10,
            format: 1,
            rotation_angle: -30,
            username_display: { status: true, content: 'uos', index: 1 },
            custom_display: { content: 'transparencyTest', index: 2 },
        });
        await system.exec(`${qdbus} --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '${watermarkPolicyFullOpaque}'`);
        await agent.aiWaitFor('屏幕显示水印内容（不包括桌面右下角榫卯图标旁边的授权水印）', { timeout: 15000 });

        // 确认水印状态仍生效
        const statusRes2 = await system.exec(`${qdbus} com.deepin.watermark /com/deepin/watermark com.deepin.watermark.watermarkStatus 2>/dev/null`);
        console.log(`步骤2：水印状态: ${statusRes2.stdout.trim()}`);
        assertTrue(statusRes2.stdout.trim() === 'true', '步骤2：水印状态未生效（watermarkStatus != true）');

        // 预期：关闭特效模式不支持透明度设置，仅显示水印文字，避免产生黑块
        await agent.aiAssert(
            '屏幕显示水印文字（不包括桌面右下角榫卯图标旁边的授权水印），水印文字内容包含"uos"和"transparencyTest"，水印文字颜色为黑色且清晰可见，屏幕上没有大面积黑色色块或黑底背景，水印文字以外区域为正常桌面背景，仅显示水印文字本身',
            '步骤2：关闭特效后产生黑块或透明度异常生效'
        );
        await agent.logScreenshot('步骤2-关闭窗口特效仅显示水印文字无黑块');
        console.log('步骤2通过：关闭特效模式不支持透明度设置，仅显示水印文字，无黑块');

    }, { timeout: 1800000, tags: ['1939271', 'level3', 'professional_1060', 'screen_watermark'] });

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
