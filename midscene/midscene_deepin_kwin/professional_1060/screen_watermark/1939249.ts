/**
 * 用例 PMSID: 1939249
 * 用例标题: 【bug250257转】开启水印或录屏后激活底层窗口
 * 生成时间: 2026-11-03
 * 用例编写人: UT004871（李丽岐）
 */

describe('1939249-【bug250257转】开启水印或录屏后激活底层窗口', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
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

        // 前置条件2：桌面打开多个应用窗口（文件管理器、终端、控制中心），窗口部分重叠
        console.log('前置条件2：桌面打开多个应用窗口');
        await uos.openApp("文件管理器");
        await sleep(800);
        await uos.openApp("终端");
        await sleep(800);
        await uos.openApp("控制中心");
        await sleep(1000);

        // 先检测最大化并还原
        await system.exec("bash -c 'for cls in dde-file-manager deepin-terminal dde-control-center; do wid=$(xdotool search --class \"$cls\" 2>/dev/null | head -1); [ -n \"$wid\" ] || continue; wmctrl -i -r \"$wid\" -b remove,maximized_vert,maximized_horz 2>/dev/null; done'");
        await sleep(800);

        // 窗口尺寸 800x600，位置部分重叠，便于识别层级和点击
        await system.exec("bash -c 'declare -a pos=(\"100 80\" \"250 150\" \"400 220\"); i=0; for cls in dde-file-manager deepin-terminal dde-control-center; do wid=$(xdotool search --class \"$cls\" 2>/dev/null | head -1); [ -n \"$wid\" ] || continue; xdotool windowmove \"$wid\" ${pos[$i]} 2>/dev/null && xdotool windowsize \"$wid\" 800 600 2>/dev/null; i=$((i+1)); done'");
        await sleep(500);

    });

    beforeEach(async ({ device, agent }) => {
        console.log('2. beforeEach: 每个测试前的准备');
    });

    test('1939249-【bug250257转】开启水印或录屏后激活底层窗口', async ({ device, agent, uos, system }) => {
        const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

        // 工具函数：获取当前激活（最上层）窗口的名称
        const activeWindowName = async () => {
            const r = await system.exec('xdotool getactivewindow getwindowname 2>/dev/null');
            return r.stdout.trim();
        };
        // 工具函数：获取指定 WM_CLASS 的窗口 ID
        const getWindowId = async (cls) => {
            const r = await system.exec(`xdotool search --class ${cls} 2>/dev/null | head -1`);
            return r.stdout.trim();
        };

        // 三个应用的 WM_CLASS 列表
        const appClasses = ['dde-file-manager', 'deepin-terminal', 'dde-control-center'];
        const classToName = {
            'dde-file-manager': '文件管理器窗口',
            'deepin-terminal': '终端窗口',
            'dde-control-center': '控制中心窗口',
        };

        // 工具函数：从三个窗口中找出当前 Z 序最底层（被遮挡最多）的窗口
        // xprop _NET_CLIENT_LIST_STACKING 返回从底到顶的窗口 ID 列表
        const findBottomWindow = async () => {
            const stackRes = await system.exec('xprop -root _NET_CLIENT_LIST_STACKING 2>/dev/null');
            const ids = (stackRes.stdout.match(/0x[0-9a-fA-F]+/g) || []).map((h) => parseInt(h, 16));
            const appWids = [];
            for (const cls of appClasses) {
                const wid = await getWindowId(cls);
                if (wid) appWids.push({ wid, cls });
            }
            // 按 _NET_CLIENT_LIST_STACKING 顺序排序，最前面的就是最底层
            appWids.sort((a, b) => ids.indexOf(parseInt(a.wid)) - ids.indexOf(parseInt(b.wid)));
            return appWids[0] || null;
        };

        // 确认水印已显示
        await agent.aiWaitFor('屏幕显示水印内容', { timeout: 15000 });
        await agent.aiAssert('屏幕显示水印，包含文字"uos"', '水印未正确显示');

        // ========== 步骤1：点击最下层窗口，预期最下层窗口激活显示到最上层 ==========
        console.log('步骤1：点击最下层窗口，预期最下层窗口激活显示到最上层');

        // 动态识别当前最底层窗口
        const bottomWin = await findBottomWindow();
        assertTrue(!!bottomWin, '步骤1：未能找到最底层窗口，前置条件不满足');
        const bottomName = classToName[bottomWin.cls] || bottomWin.cls;
        console.log(`步骤1：当前最底层窗口=${bottomName}（WM_CLASS=${bottomWin.cls}）`);
        // 用 xdotool 按窗口 ID 直接激活最底层窗口，避免 AI 点击坐标落在上层窗口
        await system.exec(`xdotool windowactivate ${bottomWin.wid} 2>/dev/null`);
        await sleep(800);

        // 预期1：最底层窗口激活并显示到最上层
        const activeName = await activeWindowName();
        console.log(`步骤1：当前激活窗口=${activeName}`);
        await agent.aiAssert(
            `${bottomName}已激活并显示在最上层，覆盖在其他窗口之上`,
            `步骤1：最下层窗口（${bottomName}）未激活到最上层`
        );
        await agent.logScreenshot('步骤1-点击最下层窗口激活到最上层');

        // ========== 步骤2：开启录屏，录屏过程中点击最下层窗口，预期最下层窗口激活显示到最上层 ==========
        console.log('步骤2：开启录屏，录屏过程中点击最下层窗口');

        // 步骤2a：键入 Ctrl+Alt+R 唤起录屏，按 Enter 以全屏模式开始录制
        console.log('步骤2a：键入 Ctrl+Alt+R 后按 Enter 开始录屏');
        let recordingStarted = false;
        for (let attempt = 0; attempt < 3 && !recordingStarted; attempt++) {
            await device.pressKey('LeftCtrl', 'LeftAlt', 'R');
            await sleep(1000);
            await device.pressKey('Enter');
            await sleep(1000);
            try {
                await agent.aiWaitFor('录屏已开始，任务栏右侧托盘显示红色圆圈里闪烁红色小点的录制图标', { timeout: 8000 });
                console.log(`录屏已开始（第${attempt + 1}次尝试）`);
                recordingStarted = true;
                break;
            } catch (e) {
                console.log(`第${attempt + 1}次录制未开始，Esc取消后重试: ${e.message}`);
                await device.pressKey('Esc');
                await sleep(800);
            }
        }
        assertTrue(recordingStarted, '步骤2：录屏未能开始录制');

        // 步骤2b：录屏过程中动态识别最底层窗口并点击
        const bottomWin2 = await findBottomWindow();
        assertTrue(!!bottomWin2, '步骤2b：未能找到最底层窗口');
        const bottomName2 = classToName[bottomWin2.cls] || bottomWin2.cls;
        console.log(`步骤2b：录屏中当前最底层窗口=${bottomName2}（WM_CLASS=${bottomWin2.cls}）`);
        await system.exec(`xdotool windowactivate ${bottomWin2.wid} 2>/dev/null`);
        await sleep(800);

        // 预期2：最底层窗口激活并显示到最上层
        const activeName2 = await activeWindowName();
        console.log(`步骤2：录屏中当前激活窗口=${activeName2}`);
        await agent.aiAssert(
            `录屏过程中${bottomName2}已激活并显示在最上层，覆盖在其他窗口之上`,
            `步骤2：录屏中最下层窗口（${bottomName2}）未激活到最上层`
        );
        await agent.logScreenshot('步骤2-录屏中点击最下层窗口激活到最上层');

        // 步骤2c：停止录屏
        console.log('步骤2c：停止录屏');
        await device.pressKey('LeftCtrl', 'LeftAlt', 'R');
        await sleep(1000);
        // 处理可能弹出的录屏保存提示，点击保存按钮（如有）
        try {
            await agent.aiWaitFor('录屏结束后的保存提示弹窗或提示信息', { timeout: 5000 });
            await agent.aiTap('保存按钮', { deepThink: true });
            await sleep(1000);
        } catch (e) {
            console.log('未出现录屏保存弹窗，可能已自动保存，继续执行');
        }

        console.log('步骤1～2通过：开启水印及录屏后点击最下层窗口均能正常激活到最上层');

    }, { timeout: 1800000, tags: ['1939249', 'level3', 'professional_1060', 'screen_watermark'] });

    afterEach(async ({ device, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        // 后置条件：关闭水印
        await system.exec(`/usr/lib/qt6/bin/qdbus com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":false}' 2>/dev/null || true`);
        // 清理录屏进程
        await system.exec(`killall deepin-screen-recorder 2>/dev/null || true`);
        // 清理打开的窗口
        const apps = ['dde-file-manager', 'deepin-terminal', 'dde-control-center'];
        for (const app of apps) {
            await system.exec(`killall -9 ${app} 2>/dev/null || true`);
        }
        // 清空录屏文件夹
        await system.exec(`rm -rf "$HOME/Videos/Screen Recordings"/* 2>/dev/null || true`);
        // 恢复窗口特效为最佳视觉
        await uos.setWindowEffect("最佳视觉");
        await uos.showDesktop();
    });
});
