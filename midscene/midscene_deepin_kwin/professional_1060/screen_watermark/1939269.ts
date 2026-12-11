/**
 * 用例 PMSID: 1939269
 * 用例标题: 【X11】水印置顶显示-关闭窗口特效模式-切换工作区（super+数字键）
 * 生成时间: 2026-11-03
 * 用例编写人: UT004871（李丽岐）
 */

describe('1939269-【X11】水印置顶显示-关闭窗口特效模式-切换工作区（super+数字键）', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        const { cleanDesktopEnvironment } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
        await cleanDesktopEnvironment(device, uos, agent);
        await uos.showDesktop();

        // 前置条件1：关闭窗口特效（1070+ 设置最佳性能等同于关闭窗口特效）
        await uos.setWindowEffect("最佳性能");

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

        // 前置条件1续：打开水印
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
            custom_display: { content: '水印测试', index: 2 },
        });
        await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '${watermarkPolicy}'`);

        // 前置条件2：增加工作区到4个（关闭特效模式下用 wmctrl 设置 X11 虚拟桌面数量）
        const workspaceCount = async () => {
            const r = await system.exec('wmctrl -d 2>/dev/null | wc -l');
            return parseInt(r.stdout.trim(), 10) || 0;
        };
        await system.exec('wmctrl -n 4');
        let wsOk = false;
        for (let i = 0; i < 20; i++) {
            if (await workspaceCount() >= 4) { wsOk = true; break; }
            await sleep(800);
        }
        const wsTotal = await workspaceCount();
        console.log(`前置条件2：当前工作区数量=${wsTotal}`);
        assertTrue(wsOk, `前置条件2失败：工作区数量未增加到4，实际=${wsTotal}`);

    });

    beforeEach(async ({ device, agent }) => {
        console.log('2. beforeEach: 每个测试前的准备');
    });

    test('1939269-【X11】水印置顶显示-关闭窗口特效模式-切换工作区（super+数字键）', async ({ device, agent, uos, system }) => {
        const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

        // 工具函数：获取当前工作区序号（0基），wmctrl -d 输出中带 * 的行为当前桌面
        const currentDesktop = async () => {
            const r = await system.exec('wmctrl -d 2>/dev/null');
            const lines = r.stdout.trim().split('\n');
            for (let idx = 0; idx < lines.length; idx++) {
                if (lines[idx].includes('*')) return idx;
            }
            return -1;
        };

        // 确认水印已显示
        await agent.aiWaitFor('屏幕显示水印内容', { timeout: 15000 });
        await agent.aiAssert('屏幕显示水印，包含文字"uos"', '水印未正确显示');

        // 步骤1～4：依次键入 super+1/2/3/4，预期切换到对应工作区且水印置顶显示
        for (let n = 1; n <= 4; n++) {
            console.log(`步骤${n}：键入 super+${n}，切换到工作区${n}且水印置顶显示`);
            await device.pressKey('Super', `${n}`);
            await sleep(1000);

            // 预期1：当前工作区已切换为第 n 个（确定性校验）
            const desk = await currentDesktop();
            console.log(`步骤${n}：当前工作区序号=${desk}（应为${n - 1}）`);
            assertTrue(desk === n - 1, `步骤${n}：未切换到工作区${n}，当前工作区序号=${desk}`);

            // 预期2：水印在该工作区置顶显示
            await agent.aiAssert(
                '屏幕显示水印，水印文字"uos"在桌面或窗口上方置顶显示，水印覆盖在最上层',
                `步骤${n}：工作区${n}水印未置顶显示`
            );
            await agent.logScreenshot(`步骤${n}-super+${n}工作区${n}水印置顶`);
        }

        console.log('步骤1～4通过：关闭特效模式切换工作区时水印均置顶显示');

    }, { timeout: 1800000, tags: ['1939269', 'level1', 'professional_1060', 'screen_watermark'] });

    afterEach(async ({ device, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        // 后置条件：关闭水印
        await system.exec(`/usr/lib/qt6/bin/qdbus com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":false}' 2>/dev/null || true`);
        // 恢复工作区数量为2并切回第1个工作区
        await system.exec('wmctrl -n 2 2>/dev/null || true');
        await system.exec('wmctrl -s 0 2>/dev/null || true');
        // 恢复窗口特效为最佳视觉
        await uos.setWindowEffect("最佳视觉");
        await uos.showDesktop();
    });
});
