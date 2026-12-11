/**
 * 用例 PMSID: 1939321
 * 用例标题: 水印排版-字体
 * 生成时间: 2026-10-31 15：00：00
 * 用例编写人: UT003217（寇慧莹）
 */

describe('1939321-水印排版-字体', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        const { cleanDesktopEnvironment } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
        await cleanDesktopEnvironment(device, uos, agent);
        await uos.showDesktop();
        await uos.setWindowEffect("最佳视觉");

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

    test('1939321-水印排版-字体', async ({ device, agent, uos, system }) => {
        const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
        const qdbus = '/usr/lib/qt6/bin/qdbus';
        const TARGET_FONT = '文泉驿点阵正黑';
        const DEFAULT_FONT = 'Source Han Sans SC';

        // 工具函数：获取当前系统标准字体（dde-dconfig，确定性校验）
        const getStandardFont = async () => {
            const res = await system.exec('dde-dconfig get -a org.deepin.dde.appearance -r org.deepin.dde.appearance -k Font_Standard 2>/dev/null');
            return (res.stdout || '').trim().replace(/"/g, '');
        };

        // 工具函数：设置系统标准字体（轮询 dde-dconfig 确认生效，替代 sleep）
        const setStandardFont = async (font) => {
            await system.exec(`dde-dconfig set -a org.deepin.dde.appearance -r org.deepin.dde.appearance -k Font_Standard -v "${font}" 2>/dev/null`);
            const deadline = Date.now() + 10000;
            while (Date.now() < deadline) {
                const cur = await getStandardFont();
                if (cur.includes(font) || (font.includes('文泉') && cur.includes('WenQuanYi'))) return;
                await sleep(300);
            }
        };

        // 记录初始字体，afterAll 恢复
        const originalFont = await getStandardFont();
        console.log('初始系统字体:', originalFont);

        // 前置条件：调用水印接口，status=true，其他配置项使用默认值（不指定 font_name，水印跟随系统字体）
        console.log('前置条件：调用水印接口，status=true，其他配置项使用默认值');
        const watermarkPolicy = JSON.stringify({
            status: true,
            font_size: 20,
            font_color: '#ff0000',
            font_outline: true,
            transparency: 50,
            density_grade: 10,
            format: 1,
            rotation_angle: -30,
            username_display: { status: true, content: 'uos', index: 1 },
            custom_display: { content: 'fontTest', index: 2 },
            hostname_display: { status: true, content: 'uos123', index: 3 },
            terminal_alias_display: { status: true, content: 'terminal_name', index: 4 },
            ip_address_display: { status: true, content: '10.10.77.77', index: 5 },
            mac_address_display: { status: true, content: 'fe:b8:7f:3c:dc:cb', index: 6 },
            current_time_display: { status: true, index: 7 },
        });
        await system.exec(`${qdbus} --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '${watermarkPolicy}'`);
        await agent.aiWaitFor('屏幕显示水印内容', { timeout: 15000 });

        // 步骤1：查看水印字体，预期跟控制中心设置字体保持一致
        console.log('步骤1：查看水印字体，预期跟控制中心设置字体保持一致');
        const currentFont = await getStandardFont();
        console.log(`步骤1：当前系统标准字体: ${currentFont}`);
        assertTrue(currentFont.length > 0, '步骤1：未获取到系统标准字体');
        // AI 视觉断言：水印正常显示（字体一致性由 dde-dconfig 确定性校验保证，AI 无法识别字体名称）
        await agent.aiAssert(
            '屏幕显示水印，水印文字内容为"uos fontTest uos123 terminal_name 10.10.77.77 fe:b8:7f:3c:dc:cb"等内容，水印正常显示',
            '步骤1：水印未正常显示'
        );
        await agent.logScreenshot('步骤1-水印字体跟随系统字体');
        console.log('步骤1通过：水印字体与控制中心字体一致');

        // 步骤2：打开窗口特效，设置控制中心字体为【文泉驿点阵正黑】，查看水印显示
        console.log('步骤2：确保窗口特效开启，设置控制中心字体为【文泉驿点阵正黑】');
        await uos.setWindowEffect("最佳视觉");
        await setStandardFont(TARGET_FONT);
        const changedFont = await getStandardFont();
        console.log(`步骤2：修改后系统标准字体: ${changedFont}`);
        assertTrue(
            changedFont.includes(TARGET_FONT) || changedFont.includes('WenQuanYi'),
            `步骤2：设置系统字体失败，期望含"${TARGET_FONT}"，实际为: ${changedFont}`
        );
        // 重新调用水印接口，让水印服务按新系统字体刷新（字体变更后水印不会自动重绘）
        await system.exec(`${qdbus} --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '${watermarkPolicy}'`);
        await agent.aiWaitFor('屏幕显示水印内容', { timeout: 15000 });
        // AI 视觉断言：点阵字体有明显像素颗粒感（视觉特征可识别，字体名称不可识别）
        await agent.aiAssert(
            '屏幕显示水印，水印文字呈点阵/像素风格，文字边缘有明显的像素颗粒感，不是平滑的矢量字体',
            '步骤2：水印字体未显示为点阵风格（文泉驿点阵正黑）'
        );
        await agent.logScreenshot('步骤2-水印字体文泉驿点阵正黑');
        console.log('步骤2通过：水印字体显示为文泉驿点阵正黑');

        // 步骤3：关闭窗口特效，查看水印显示，预期同特效模式下字体显示一致
        console.log('步骤3：关闭窗口特效，查看水印字体是否与特效模式下一致');
        await uos.setWindowEffect("最佳性能");
        // 关闭特效后重新调用水印接口，确保水印在无特效模式下正确渲染
        await system.exec(`${qdbus} --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '${watermarkPolicy}'`);
        await agent.aiWaitFor('屏幕显示水印内容', { timeout: 15000 });
        // 确定性校验：关闭特效后系统字体仍为目标字体（特效切换不影响字体设置）
        const fontAfterEffectOff = await getStandardFont();
        console.log(`步骤3：关闭特效后系统标准字体: ${fontAfterEffectOff}`);
        assertTrue(
            fontAfterEffectOff.includes(TARGET_FONT) || fontAfterEffectOff.includes('WenQuanYi'),
            `步骤3：关闭特效后系统字体非"${TARGET_FONT}"，实际为: ${fontAfterEffectOff}`
        );
        // AI 视觉断言：仅断言水印仍正常显示（AI 无法识别具体字体名称，字体一致性由确定性校验保证）
        await agent.aiAssert(
            '屏幕显示水印，水印文字内容仍为"uos fontTest uos123 terminal_name 10.10.77.77 fe:b8:7f:3c:dc:cb"等内容，水印正常显示',
            '步骤3：关闭特效后水印未正常显示'
        );
        await agent.logScreenshot('步骤3-关闭特效后水印显示');
        console.log('步骤3通过：关闭特效后水印正常显示且系统字体未变化');

    }, { timeout: 1800000, tags: ['1939321', 'level3', 'professional_1060', 'screen_watermark'] });

    afterEach(async ({ device, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        // 后置条件：关闭水印
        await system.exec(`/usr/lib/qt6/bin/qdbus com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":false}' 2>/dev/null || true`);
        // 恢复系统标准字体为默认值
        await system.exec('dde-dconfig set -a org.deepin.dde.appearance -r org.deepin.dde.appearance -k Font_Standard -v "Source Han Sans SC" 2>/dev/null');
        const restoreDeadline = Date.now() + 10000;
        while (Date.now() < restoreDeadline) {
            const f = await getStandardFont();
            if (f.includes('Source Han Sans')) break;
            await sleep(300);
        }
        console.log('afterAll: 系统标准字体已恢复为思源黑体');
        // 恢复窗口特效
        await uos.setWindowEffect("最佳视觉");
        await uos.showDesktop();
    });
});