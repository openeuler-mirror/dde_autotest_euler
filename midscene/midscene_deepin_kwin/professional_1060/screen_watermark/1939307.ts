/**
 * 用例 PMSID: 1939307
 * 用例标题: 水印配置-3D特效-字号
 * 生成时间: 2026-11-02
 * 用例编写人: UT003217（寇慧莹）
 */

describe('1939307-水印配置-3D特效-字号', () => {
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

    test('1939307-水印配置-3D特效-字号', async ({ device, agent, uos, system }) => {
        const qdbus = '/usr/lib/qt6/bin/qdbus';

        // 前置条件：确认窗口特效已开启（3D特效模式）
        const compResult = await system.exec(`qdbus com.deepin.wm /com/deepin/wm org.freedesktop.DBus.Properties.Get com.deepin.wm compositingEnabled 2>/dev/null`);
        console.log('窗口特效状态:', compResult.stdout.trim());
        assertTrue(compResult.stdout.trim() === 'true', '前置条件不满足：窗口特效未开启（应为3D特效模式）');

        // 工具函数：构建水印策略 JSON，font_size 可变，其他使用默认值
        // 说明：用短内容 FontSzTest，水平排列不倾斜，完全不透明黑色，排除版式/透明度/颜色干扰，AI 聚焦字号
        const buildPolicy = (fontSize) => JSON.stringify({
            status: true,
            font_size: fontSize,
            font_color: '#000000',
            font_name: 'CESI黑体',
            font_outline: true,
            transparency: 100,
            density_grade: 10,
            format: 1,
            rotation_angle: 0,
            username_display: { status: true, content: 'FontSzTest', index: 1 },
        });

        // 工具函数：调用水印接口并确认状态生效
        const setWatermark = async (fontSize, stepDesc) => {
            const policy = buildPolicy(fontSize);
            await system.exec(`${qdbus} --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '${policy}'`);
            await agent.aiWaitFor('屏幕显示重复平铺水印内容', { timeout: 15000 });
            const statusRes = await system.exec(`${qdbus} com.deepin.watermark /com/deepin/watermark com.deepin.watermark.watermarkStatus 2>/dev/null`);
            console.log(`${stepDesc}：水印状态: ${statusRes.stdout.trim()}（font_size=${fontSize}）`);
            assertTrue(statusRes.stdout.trim() === 'true', `${stepDesc}：水印状态未生效（watermarkStatus != true）`);
        };

        // 步骤1：font_size=11，截图并用 AI 估算水印文字像素高度
        console.log('步骤1：调用水印接口，font_size=11');
        await setWatermark(11, '步骤1');
        await agent.aiAssert(
            '屏幕显示水印，水印文字内容为"FontSzTest"，水印文字清晰可辨认',
            '步骤1：font_size=11 时水印异常'
        );
        await agent.logScreenshot('步骤1-fontSize11');
        // 用 aiQuery 让 AI 返回水印文字的近似像素高度（整数），用于后续对比
        const fontSize11Height = await agent.aiQuery('只返回一个整数：屏幕上水印文字"FontSzTest"中单个字符的大致像素高度（不含间距），不要多余描述');
        console.log(`步骤1：AI 估算 font_size=11 水印文字像素高度 = ${fontSize11Height}`);

        // 步骤2：font_size=20，截图并用 AI 估算水印文字像素高度，与步骤1对比
        console.log('步骤2：调用水印接口，font_size=20');
        await setWatermark(20, '步骤2');
        await agent.aiAssert(
            '屏幕显示水印，水印文字内容为"FontSzTest"，水印文字清晰可辨认',
            '步骤2：font_size=20 时水印异常'
        );
        await agent.logScreenshot('步骤2-fontSize20');
        const fontSize20Height = await agent.aiQuery('只返回一个整数：屏幕上水印文字"FontSzTest"中单个字符的大致像素高度（不含间距），不要多余描述');
        console.log(`步骤2：AI 估算 font_size=20 水印文字像素高度 = ${fontSize20Height}`);

        // 对比：font_size=20 的文字像素高度应明显大于 font_size=11
        const height11 = Number(fontSize11Height);
        const height20 = Number(fontSize20Height);
        console.log(`字号对比：font_size=11 高度=${height11}px，font_size=20 高度=${height20}px`);
        assertTrue(
            !isNaN(height11) && !isNaN(height20) && height20 > height11,
            `步骤2：font_size=20 水印文字高度（${height20}px）未明显大于 font_size=11（${height11}px），字号可能未生效`
        );
        console.log('步骤2通过：font_size=20 水印字号明显大于 font_size=11');

        // 步骤3：font_size=空/NaN/28，无异常错误显示
        // 步骤3a：font_size=""（空值）
        console.log('步骤3a：调用水印接口，font_size=""（空值）');
        const emptyPolicy = buildPolicy('');
        await system.exec(`${qdbus} --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '${emptyPolicy}'`);
        await agent.aiWaitFor('屏幕显示水印内容', { timeout: 15000 });
        const emptyStatus = await system.exec(`${qdbus} com.deepin.watermark /com/deepin/watermark com.deepin.watermark.watermarkStatus 2>/dev/null`);
        console.log(`步骤3a：水印状态: ${emptyStatus.stdout.trim()}（font_size=空）`);
        assertTrue(emptyStatus.stdout.trim() === 'true', '步骤3a：font_size=空 时水印状态未生效');
        await agent.aiAssert(
            '屏幕上重复平铺着大量水印文字，水印内容为"FontSzTest"，水印内容清晰可辨认',
            '步骤3a：font_size=空 时屏幕无水印显示'
        );
        await agent.logScreenshot('步骤3a-fontSize空值');

        // 步骤3b：font_size=NaN（异常值）
        // 说明：JSON 标准不支持 NaN 字面量，JSON.stringify(NaN) 输出 null，故用 null 模拟"非数字"异常值
        console.log('步骤3b：调用水印接口，font_size=null（模拟NaN异常值）');
        const nanPolicy = buildPolicy(null);
        await system.exec(`${qdbus} --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '${nanPolicy}'`);
        await agent.aiWaitFor('屏幕显示水印内容', { timeout: 15000 });
        const nanStatus = await system.exec(`${qdbus} com.deepin.watermark /com/deepin/watermark com.deepin.watermark.watermarkStatus 2>/dev/null`);
        console.log(`步骤3b：水印状态: ${nanStatus.stdout.trim()}（font_size=null）`);
        assertTrue(nanStatus.stdout.trim() === 'true', '步骤3b：font_size=NaN(null) 时水印状态未生效');
        await agent.aiAssert(
            '屏幕上重复平铺着大量水印文字，水印内容为"FontSzTest"，水印内容清晰可辨认',
            '步骤3b：font_size=NaN(null) 时屏幕无水印显示'
        );
        await agent.logScreenshot('步骤3b-fontSizeNaN');

        // 步骤3c：font_size=28（超范围值）
        console.log('步骤3c：调用水印接口，font_size=28（超范围值）');
        await setWatermark(28, '步骤3c');
        await agent.aiAssert(
            '屏幕上重复平铺着大量水印文字，水印内容为"FontSzTest"，水印内容清晰可辨认',
            '步骤3c：font_size=28 时屏幕无水印显示'
        );
        await agent.logScreenshot('步骤3c-fontSize28');

        console.log('步骤3通过：异常字号值下水印无异常错误显示');

    }, { timeout: 1800000, tags: ['1939307', 'level3', 'professional_1060', 'screen_watermark'] });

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