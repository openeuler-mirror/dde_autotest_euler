/**
 * 用例 PMSID: 1939309
 * 用例标题: 水印配置-3D特效-透明度
 * 生成时间: 2026-10-31
 * 用例编写人: UT003217（寇慧莹）
 */

describe('1939309-水印配置-3D特效-透明度', () => {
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

    test('1939309-水印配置-3D特效-透明度', async ({ device, agent, uos, system }) => {
        const qdbus = '/usr/lib/qt6/bin/qdbus';

        // 前置条件：确认窗口特效已开启（3D特效模式）
        const compResult = await system.exec(`qdbus com.deepin.wm /com/deepin/wm org.freedesktop.DBus.Properties.Get com.deepin.wm compositingEnabled 2>/dev/null`);
        console.log('窗口特效状态:', compResult.stdout.trim());
        assertTrue(compResult.stdout.trim() === 'true', '前置条件不满足：窗口特效未开启（应为3D特效模式）');

        // 工具函数：构建水印策略 JSON，transparency 可变，其他使用默认值
        const buildPolicy = (transparency) => JSON.stringify({
            status: true,
            font_size: 20,
            font_color: '#ff0000',
            font_name: 'CESI黑体',
            font_outline: true,
            transparency: transparency,
            density_grade: 10,
            format: 2,
            rotation_angle: -30,
            username_display: { status: true, content: 'uos', index: 1 },
            custom_display: { content: 'transparencyTest', index: 2 },
            hostname_display: { status: true, content: 'uos123', index: 3 },
            terminal_alias_display: { status: true, content: 'terminal_name', index: 4 },
            ip_address_display: { status: true, content: '10.10.77.77', index: 5 },
            mac_address_display: { status: true, content: 'fe:b8:7f:3c:dc:cb', index: 6 },
            current_time_display: { status: true, index: 7 },
        });

        // 工具函数：调用水印接口并确认状态生效
        const setWatermark = async (transparency, stepDesc) => {
            const policy = buildPolicy(transparency);
            await system.exec(`${qdbus} --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '${policy}'`);
            const statusRes = await system.exec(`${qdbus} com.deepin.watermark /com/deepin/watermark com.deepin.watermark.watermarkStatus 2>/dev/null`);
            console.log(`${stepDesc}：水印状态: ${statusRes.stdout.trim()}（transparency=${transparency}）`);
            assertTrue(statusRes.stdout.trim() === 'true', `${stepDesc}：水印状态未生效（watermarkStatus != true）`);
        };

        // 步骤1：transparency=0，全透明
        console.log('步骤1：调用水印接口，transparency=0（全透明）');
        await setWatermark(0, '步骤1');
        // 预期：屏幕显示水印，显示全部水印内容，水印文字填充的透明效果为全透明，描边的透明度为全透明
        await agent.aiAssert(
            '屏幕水印文字几乎不可见，不包括桌面右下角榫卯图标旁边的代表授权状态的水印',
            '步骤1：transparency=0 时水印透明效果异常'
        );
        await agent.logScreenshot('步骤1-transparency0-全透明');

        // 步骤2：transparency=70，70%透明度
        console.log('步骤2：调用水印接口，transparency=70（70%透明度）');
        await setWatermark(70, '步骤2');
        // 预期：屏幕显示水印，显示全部水印内容，水印文字填充的透明效果为70%透明度，描边的透明度为14%
        await agent.aiAssert(
            '屏幕存在大量重复平铺的水印文字（不包括桌面右下角榫卯图标旁边的授权水印），水印文字呈半透明效果，文字可见但有一定透明度，能清晰辨认水印内容',
            '步骤2：transparency=70 时水印透明效果异常'
        );
        await agent.logScreenshot('步骤2-transparency70-半透明');

        // 步骤3：transparency=100，完全不透明
        console.log('步骤3：调用水印接口，transparency=100（完全不透明）');
        await setWatermark(100, '步骤3');
        // 预期：屏幕显示水印，显示全部水印内容，水印文字填充的透明效果为完全不透明，描边的透明度为20%
        await agent.aiAssert(
            '屏幕存在大量重复平铺的水印文字（不包括桌面右下角榫卯图标旁边的授权水印），水印文字完全不透明、清晰可见，文字内容清晰可辨认',
            '步骤3：transparency=100 时水印透明效果异常'
        );
        await agent.logScreenshot('步骤3-transparency100-完全不透明');

        // 步骤4：transparency=-20（异常值），无异常错误显示
        console.log('步骤4：调用水印接口，transparency=-20（异常值）');
        await setWatermark(-20, '步骤4');
        // 预期：屏幕无异常错误显示
        await agent.aiAssert(
            '屏幕存在大量重复平铺的水印文字（不包括桌面右下角榫卯图标旁边的授权水印），水印正常显示',
            '步骤4：transparency=-20 时屏幕无水印显示'
        );
        await agent.logScreenshot('步骤4-transparency-20-异常值');

        // 步骤4续：transparency=200（超范围值），无异常错误显示
        console.log('步骤4续：调用水印接口，transparency=200（超范围值）');
        await setWatermark(200, '步骤4续200');
        await agent.aiAssert(
            '屏幕存在大量重复平铺的水印文字（不包括桌面右下角榫卯图标旁边的授权水印），水印正常显示',
            '步骤4续：transparency=200 时屏幕无水印显示'
        );
        await agent.logScreenshot('步骤4-transparency200-超范围值');

        // 步骤4续：transparency=NaN（异常值），无异常错误显示
        // 说明：JSON 标准不支持 NaN 字面量，JSON.stringify(NaN) 输出 null，故用 null 模拟"非数字"异常值
        // setWatermark 无法直接传 null（buildPolicy 会保留原始值），这里直接构建策略并调用
        console.log('步骤4续：调用水印接口，transparency=null（模拟NaN异常值）');
        const nanPolicy = buildPolicy(null);
        await system.exec(`${qdbus} --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '${nanPolicy}'`);
        const nanStatusRes = await system.exec(`${qdbus} com.deepin.watermark /com/deepin/watermark com.deepin.watermark.watermarkStatus 2>/dev/null`);
        console.log(`步骤4续：水印状态: ${nanStatusRes.stdout.trim()}（transparency=null）`);
        assertTrue(nanStatusRes.stdout.trim() === 'true', '步骤4续：transparency=null 时水印状态未生效');
        await agent.aiAssert(
            '屏幕无水印（不包括桌面右下角榫卯图标旁边的授权水印），屏幕正常显示',
            '步骤4续：transparency=NaN(null) 时屏幕异常'
        );
        await agent.logScreenshot('步骤4-transparencyNaN-异常值');

        console.log('步骤4通过：异常透明度值下水印无异常错误显示');

    }, { timeout: 1800000, tags: ['1939309', 'level3', 'professional_1060', 'screen_watermark'] });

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