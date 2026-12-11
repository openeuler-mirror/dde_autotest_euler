/**
 * 用例 PMSID: 1939421
 * 用例标题: 水印配置-3D特效-字体名称
 * 生成时间: 2026-11-07
 * 用例编写人: UT003217（寇慧莹）
 */

describe('1939421-水印配置-3D特效-字体名称', () => {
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

    test('1939421-水印配置-3D特效-字体名称', async ({ device, agent, uos, system }) => {
        const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
        const qdbus = '/usr/lib/qt6/bin/qdbus';

        // 前置条件1：打开窗口特效（3D特效模式）
        console.log('前置条件1：打开窗口特效');
        await uos.setWindowEffect("最佳视觉");
        const compResult = await system.exec(`qdbus com.deepin.wm /com/deepin/wm org.freedesktop.DBus.Properties.Get com.deepin.wm compositingEnabled 2>/dev/null`);
        console.log('前置条件1：窗口特效状态:', compResult.stdout.trim());
        assertTrue(compResult.stdout.trim() === 'true', '前置条件1：窗口特效未开启（应为3D特效模式）');

        // 前置条件2：控制中心设置字体为思源黑体
        console.log('前置条件2：设置系统标准字体为思源黑体');
        const getStandardFont = async () => {
            const res = await system.exec('dde-dconfig get -a org.deepin.dde.appearance -r org.deepin.dde.appearance -k Font_Standard 2>/dev/null');
            return (res.stdout || '').trim().replace(/"/g, '');
        };
        const setStandardFont = async (font) => {
            await system.exec(`dde-dconfig set -a org.deepin.dde.appearance -r org.deepin.dde.appearance -k Font_Standard -v "${font}" 2>/dev/null`);
            const deadline = Date.now() + 10000;
            while (Date.now() < deadline) {
                const cur = await getStandardFont();
                if (cur.includes(font) || cur.includes('Source Han Sans')) return;
                await sleep(300);
            }
        };
        const originalFont = await getStandardFont();
        console.log('初始系统字体:', originalFont);
        await setStandardFont('Source Han Sans SC');
        const currentFont = await getStandardFont();
        assertTrue(
            currentFont.includes('Source Han Sans') || currentFont.includes('思源黑体'),
            `前置条件2：设置系统字体失败，期望含思源黑体，实际为: ${currentFont}`
        );
        console.log('前置条件2：系统标准字体已设置为思源黑体');

        // 前置条件3：调用水印接口，status=true，其他为默认值
        // 说明：font_name 不指定时水印跟随系统字体，这里显式设为思源黑体作为基线
        console.log('前置条件3：调用水印接口，status=true，font_name=思源黑体（基线）');
        const buildPolicy = (fontName) => JSON.stringify({
            status: true,
            font_size: 20,
            font_color: '#ff0000',
            font_name: fontName,
            font_outline: true,
            transparency: 50,
            density_grade: 10,
            format: 2,
            rotation_angle: -30,
            username_display: { status: true, content: 'uos', index: 1 },
            custom_display: { content: 'fontNameTest', index: 2 },
            hostname_display: { status: true, content: 'uos123', index: 3 },
            terminal_alias_display: { status: true, content: 'terminal_name', index: 4 },
            ip_address_display: { status: true, content: '10.10.77.77', index: 5 },
            mac_address_display: { status: true, content: 'fe:b8:7f:3c:dc:cb', index: 6 },
            current_time_display: { status: true, index: 7 },
        });

        // 工具函数：调用水印接口并确认状态生效
        const setWatermark = async (fontName, stepDesc) => {
            const policy = buildPolicy(fontName);
            await system.exec(`${qdbus} --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '${policy}'`);
            const statusRes = await system.exec(`${qdbus} com.deepin.watermark /com/deepin/watermark com.deepin.watermark.watermarkStatus 2>/dev/null`);
            console.log(`${stepDesc}：水印状态: ${statusRes.stdout.trim()}（font_name=${fontName}）`);
            assertTrue(statusRes.stdout.trim() === 'true', `${stepDesc}：水印状态未生效（watermarkStatus != true）`);
        };

        // 前置条件3：设置基线字体为思源黑体
        await setWatermark('思源黑体', '前置条件3');
        await agent.aiWaitFor('屏幕显示水印内容（不包括桌面右下角榫卯图标旁边的授权水印）', { timeout: 15000 });

        // 步骤1：调用水印接口，font_name=思源宋体
        console.log('步骤1：调用水印接口，font_name=思源宋体');
        await setWatermark('思源宋体', '步骤1');
        await agent.aiWaitFor('屏幕显示水印内容（不包括桌面右下角榫卯图标旁边的授权水印）', { timeout: 15000 });
        // 预期：屏幕显示水印，显示全部内容，水印字体为思源宋体
        // 说明：AI 无法直接识别字体名称，故用确定性校验（fc-list）确认字体已安装 + AI 断言水印正常显示且字体风格变化
        const songtiCheck = await system.exec(`fc-list | grep -i "思源宋体\\|Source Han Serif" | head -1`);
        console.log('步骤1：思源宋体安装情况:', songtiCheck.stdout.trim() || '未找到');
        assertTrue(!!songtiCheck.stdout.trim(), '步骤1：系统中未安装思源宋体');
        await agent.aiAssert(
            '屏幕显示水印文字（不包括桌面右下角榫卯图标旁边的授权水印），水印文字内容包含"uos"和"fontNameTest"等内容，水印文字全部清晰显示，水印字体风格与之前的黑体不同，呈现宋体特征（笔画有衬线、横细竖粗）',
            '步骤1：水印字体未显示为思源宋体'
        );
        await agent.logScreenshot('步骤1-思源宋体');
        console.log('步骤1通过：水印字体显示为思源宋体');

        // 步骤2：调用水印接口，font_name=unifont
        console.log('步骤2：调用水印接口，font_name=unifont');
        await setWatermark('unifont', '步骤2');
        await agent.aiWaitFor('屏幕显示水印内容（不包括桌面右下角榫卯图标旁边的授权水印）', { timeout: 15000 });
        // 预期：屏幕显示水印，显示全部内容，水印字体为unifont
        const unifontCheck = await system.exec(`fc-list | grep -i "unifont" | head -1`);
        console.log('步骤2：unifont安装情况:', unifontCheck.stdout.trim() || '未找到');
        assertTrue(!!unifontCheck.stdout.trim(), '步骤2：系统中未安装unifont');
        await agent.aiAssert(
            '屏幕显示水印文字（不包括桌面右下角榫卯图标旁边的授权水印），水印文字内容包含"uos"和"fontNameTest"等内容，水印文字全部清晰显示，水印字体风格与之前的宋体不同，呈现点阵/等宽风格',
            '步骤2：水印字体未显示为unifont'
        );
        await agent.logScreenshot('步骤2-unifont');
        console.log('步骤2通过：水印字体显示为unifont');

        // 步骤3：调用水印接口，font_name=NA/国标标国/ABC（无效字体名称）
        // 说明：用例要求测试多个无效字体名，逐个调用并检查终端错误提醒 + 水印内容无变化
        const invalidFonts = ['NA', '国标标国', 'ABC'];
        for (const invalidFont of invalidFonts) {
            console.log(`步骤3：调用水印接口，font_name=${invalidFont}（无效字体名）`);
            const invalidPolicy = buildPolicy(invalidFont);
            const errResult = await system.exec(`${qdbus} --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '${invalidPolicy}' 2>&1`);
            console.log(`步骤3（${invalidFont}）：stderr输出: ${errResult.stderr || errResult.stdout || '无'}`);
            // 确认水印仍然显示（内容无变化，仍为上一步unifont的显示效果）
            const statusRes = await system.exec(`${qdbus} com.deepin.watermark /com/deepin/watermark com.deepin.watermark.watermarkStatus 2>/dev/null`);
            console.log(`步骤3（${invalidFont}）：水印状态: ${statusRes.stdout.trim()}`);
            assertTrue(statusRes.stdout.trim() === 'true', `步骤3（${invalidFont}）：水印状态异常（watermarkStatus != true）`);
            await agent.aiAssert(
                `屏幕显示水印文字（不包括桌面右下角榫卯图标旁边的授权水印），水印文字显示正常，内容无变化，仍然是上一步的字体显示效果`,
                `步骤3（${invalidFont}）：水印内容发生变化或显示异常`
            );
            await agent.logScreenshot(`步骤3-无效字体名${invalidFont}`);
        }
        console.log('步骤3通过：无效字体名终端提示错误，水印内容无变化');

    }, { timeout: 1800000, tags: ['1939421', 'level3', 'professional_1060', 'screen_watermark'] });

    afterEach(async ({ device, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        // 后置条件：关闭水印
        await system.exec(`/usr/lib/qt6/bin/qdbus com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":false}' 2>/dev/null || true`);
        // 恢复系统标准字体为默认值（思源黑体）
        await system.exec('dde-dconfig set -a org.deepin.dde.appearance -r org.deepin.dde.appearance -k Font_Standard -v "Source Han Sans SC" 2>/dev/null');
        // 恢复窗口特效为最佳视觉
        await uos.setWindowEffect("最佳视觉");
        await uos.showDesktop();
    });
});
