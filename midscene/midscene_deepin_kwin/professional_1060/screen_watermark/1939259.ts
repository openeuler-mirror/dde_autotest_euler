/**
 * 用例 PMSID: 1939259
 * 用例标题: 水印置顶显示-3D特效模式-窗口切换器alt+tab
 * 生成时间: 2026-11-03
 * 用例编写人: UT003217（寇慧莹）
 */

/**
 * 在 Alt+Tab 窗口切换器中循环按 Tab 切换到目标窗口
 * 调用前需已 keyDown("Alt")，调用后由调用方 keyUp("Alt")
 * @param agent      - AI 代理
 * @param device     - 设备对象
 * @param targetName - 目标窗口名称关键词（如"文件管理器"、"桌面"）
 * @param maxTries   - 最大尝试次数，默认10
 * @param interval   - 每次 Tab 间隔毫秒，默认1000
 * @returns 目标窗口已被选中时返回 true
 */
async function altTabSwitchTo(agent, device, targetName, maxTries = 10, interval = 1000) {
    for (let i = 0; i < maxTries; i++) {
        const highlightedApp = await agent.aiQuery(
            `只返回当前窗口切换器中高亮选中的窗口对应的应用名称（如"文件管理器"、"终端"、"浏览器"、"桌面"），不要多余描述`
        );
        console.log(`altTabSwitchTo：当前切换器高亮窗口 = ${highlightedApp}，目标 = ${targetName}`);
        if (String(highlightedApp).includes(targetName)) {
            console.log(`altTabSwitchTo：目标"${targetName}"已被选中`);
            return true;
        }
        await device.pressKey("Tab");
        await new Promise(resolve => setTimeout(resolve, interval));
    }
    console.log(`altTabSwitchTo：${maxTries} 次后仍未选中"${targetName}"`);
    return false;
}

describe('1939259-水印置顶显示-3D特效模式-窗口切换器alt+tab', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        const { cleanDesktopEnvironment } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
        await cleanDesktopEnvironment(device, uos, agent);
        await uos.showDesktop();

        // 前置条件1：打开窗口特效（3D特效模式）
        await uos.setWindowEffect("最佳视觉");

        const systemPassword = process.env.TEST_PASSWORD || '';

        // 前置2：安装 qdbus-qt6（已安装则跳过，避免不必要的 sudo 鉴权）
        const qdbusCheck = await system.exec(`dpkg -s qdbus-qt6 2>/dev/null | grep -q "Status: install ok installed" && echo installed || echo missing`);
        if (qdbusCheck.stdout.trim() !== 'installed') {
            assertFalse(!systemPassword, '未设置 TEST_PASSWORD 环境变量，无法执行 sudo 安装 qdbus-qt6');
            const result1 = await system.exec(`echo "${systemPassword}" | sudo -S apt install -y qdbus-qt6`, 180000);
            assertTrue(result1.success, `安装qdbus-qt6失败: ${result1.stderr}`);
        } else {
            console.log('前置2：qdbus-qt6 已安装，跳过 sudo 安装');
        }

        // 前置3：修改水印白名单配置，添加 qdbus 和 python3.12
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

    test('1939259-水印置顶显示-3D特效模式-窗口切换器alt+tab', async ({ device, agent, uos, system }) => {
        const qdbus = '/usr/lib/qt6/bin/qdbus';
        const { countWindowsByClass } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);

        // 前置条件：确认窗口特效已开启（3D特效模式）
        const compResult = await system.exec(`qdbus com.deepin.wm /com/deepin/wm org.freedesktop.DBus.Properties.Get com.deepin.wm compositingEnabled 2>/dev/null`);
        console.log('窗口特效状态:', compResult.stdout.trim());
        assertTrue(compResult.stdout.trim() === 'true', '前置条件不满足：窗口特效未开启（应为3D特效模式）');

        // 前置条件2：打开终端、文管、浏览器窗口
        console.log('前置条件2：打开终端、文管、浏览器窗口');
        await uos.openApp("终端");
        await uos.openApp("文件管理器");
        await uos.openApp("浏览器");
        await new Promise(resolve => setTimeout(resolve, 3000));
        // 用 xdotool 按窗口类统计，不依赖 AI 视觉
        const fmCount = await countWindowsByClass(system, 'dde-file-manager');
        const termCount = await countWindowsByClass(system, 'deepin-terminal');
        const browserCount = await countWindowsByClass(system, 'browser');
        console.log(`前置条件2：文管窗口数=${fmCount}，终端窗口数=${termCount}，浏览器窗口数=${browserCount}`);
        assertTrue(fmCount >= 1, `前置条件2：文件管理器窗口数不足1个（当前=${fmCount}）`);
        assertTrue(termCount >= 1, `前置条件2：终端窗口数不足1个（当前=${termCount}）`);
        assertTrue(browserCount >= 1, `前置条件2：浏览器窗口数不足1个（当前=${browserCount}）`);

        // 前置条件1：打开水印
        const watermarkPolicy = JSON.stringify({
            status: true,
            font_size: 20,
            font_color: '#ff0000',
            font_name: 'CESI黑体',
            font_outline: true,
            transparency: 50,
            density_grade: 10,
            format: 1,
            rotation_angle: -30,
            username_display: { status: true, content: 'uos', index: 1 },
            custom_display: { content: 'altTab测试', index: 2 },
        });
        await system.exec(`${qdbus} --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '${watermarkPolicy}'`);
        await agent.aiWaitFor('屏幕上重复平铺着水印文字内容（桌面右下角榫卯图标旁的授权水印除外）', { timeout: 15000 });
        const statusRes = await system.exec(`${qdbus} com.deepin.watermark /com/deepin/watermark com.deepin.watermark.watermarkStatus 2>/dev/null`);
        console.log(`前置条件：水印状态: ${statusRes.stdout.trim()}`);
        assertTrue(statusRes.stdout.trim() === 'true', '前置条件不满足：水印未开启');
        await agent.logScreenshot('前置-窗口已打开水印已开启');

        // 步骤1：键入alt+tab，调出窗口切换器
        console.log('步骤1：键入alt+tab，调出窗口切换器');
        await device.keyDown("Alt");
        await device.pressKey("Tab");
        // 预期：调出窗口切换器且水印置顶显示，切换器中无水印应用图标
        await agent.aiAssert(
            '屏幕中间显示了窗口切换器，切换器中包含终端、文件管理器和浏览器的窗口图标但不包含水印应用图标，屏幕上重复平铺着水印文字内容（桌面右下角榫卯图标旁的授权水印除外），水印置顶显示',
            '步骤1：alt+tab 未调出窗口切换器或切换器包含水印图标或水印未置顶显示'
        );
        await agent.logScreenshot('步骤1-altTab-窗口切换器');

        // 步骤2：连续点击tab键，响应切换窗口
        console.log('步骤2：连续点击tab键切换窗口');
        for (let i = 0; i < 3; i++) {
            await device.pressKey("Tab");
            await agent.aiAssert(
                '屏幕中间的窗口切换器仍在显示，切换器中高亮选中的窗口图标发生变化，屏幕上重复平铺着水印文字内容（桌面右下角榫卯图标旁的授权水印除外），水印置顶显示',
                `步骤2：第 ${i + 1} 次按tab键切换后窗口未响应或水印未置顶显示`
            );
            await agent.logScreenshot(`步骤2-第${i + 1}次切换`);
        }

        // 步骤3：切换到文管释放（松开Alt键），文管窗口激活
        console.log('步骤3：循环按Tab切换到文件管理器，松开Alt键释放');
        const fmSelected = await altTabSwitchTo(agent, device, '文件管理器');
        assertTrue(fmSelected, '步骤3：循环按Tab后仍未选中文件管理器窗口');
        await device.keyUp("Alt");
        await agent.aiWaitFor('文件管理器窗口已激活显示', { timeout: 10000 });
        await agent.aiAssert(
            '文件管理器窗口已激活并显示在最前面，屏幕上重复平铺着水印文字内容（桌面右下角榫卯图标旁的授权水印除外），水印置顶显示',
            '步骤3：释放后文管窗口未激活或水印未置顶显示'
        );
        await agent.logScreenshot('步骤3-文管窗口激活');

        // 歭骤4：键入alt+tab不断切换，一直切到桌面
        // 说明：alt+tab切换器中桌面是最后一个图标，需循环按tab直到选中桌面后释放
        console.log('步骤4：按住alt连续按tab切换到桌面');
        await device.keyDown("Alt");
        const desktopSelected = await altTabSwitchTo(agent, device, '桌面');
        assertTrue(desktopSelected, '步骤4：循环按tab后仍未选中桌面');
        await device.keyUp("Alt");
        await agent.aiWaitFor('桌面已显示，所有窗口已隐藏', { timeout: 10000 });
        await agent.aiAssert(
            '所有窗口已隐藏，只显示桌面背景，屏幕上重复平铺着水印文字内容（桌面右下角榫卯图标旁的授权水印除外），水印置顶显示',
            '步骤4：切换到桌面失败或窗口未隐藏或水印未置顶显示'
        );
        await agent.logScreenshot('步骤4-切回到桌面');

        // 步骤5：键入alt+tab选中任一隐藏窗口
        console.log('步骤5：alt+tab选中任一隐藏窗口调起显示');
        await device.keyDown("Alt");
        await device.pressKey("Tab");
        await device.keyUp("Alt");
        await agent.aiWaitFor('隐藏的窗口已被调起显示在桌面', { timeout: 10000 });
        await agent.aiAssert(
            '之前隐藏的窗口已被调起并显示在桌面上，屏幕上重复平铺着水印文字内容（桌面右下角榫卯图标旁的授权水印除外），水印置顶显示',
            '步骤5：选中隐藏窗口未调起或水印未置顶显示'
        );
        await agent.logScreenshot('步骤5-调起隐藏窗口');

        console.log('所有步骤通过：3D特效模式下alt+tab窗口切换器，水印始终置顶显示');

    }, { timeout: 1800000, tags: ['1939259', 'level3', 'professional_1060', 'screen_watermark'] });

    afterEach(async ({ device, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        // 后置条件：关闭水印
        await system.exec(`/usr/lib/qt6/bin/qdbus com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":false}' 2>/dev/null || true`);
        // 清理相关进程
        const apps = ['dde-file-manager', 'deepin-terminal', 'browser'];
        for (const app of apps) {
            await system.exec(`killall -9 ${app} 2>/dev/null || true`);
        }
        await uos.showDesktop();
    });
});
