/**
 * 用例 PMSID: 1939331
 * 用例标题: 水印排版-倾斜显示-分辨率为1920*1080
 * 生成时间: 2026-11-07
 * 用例编写人: UT003217（寇慧莹）
 */

describe('1939331-水印排版-倾斜显示-分辨率为1920*1080', () => {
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

    test('1939331-水印排版-倾斜显示-分辨率为1920*1080', async ({ device, agent, uos, system }) => {
        const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
        const qdbus = '/usr/lib/qt6/bin/qdbus';

        // 前置条件1：打开窗口特效（3D特效模式）
        console.log('前置条件1：打开窗口特效');
        await uos.setWindowEffect("最佳视觉");
        const compResult = await system.exec(`qdbus com.deepin.wm /com/deepin/wm org.freedesktop.DBus.Properties.Get com.deepin.wm compositingEnabled 2>/dev/null`);
        console.log('前置条件1：窗口特效状态:', compResult.stdout.trim());
        assertTrue(compResult.stdout.trim() === 'true', '前置条件1：窗口特效未开启（应为3D特效模式）');

        // 前置条件2：设置分辨率为1920*1080
        console.log('前置条件2：设置分辨率为1920*1080');
        const currentRes = await system.exec('xrandr --current 2>/dev/null | grep " connected" | head -1');
        const resMatch = currentRes.stdout.match(/(\d{3,5})x(\d{3,5})/);
        if (resMatch) {
            const currentW = parseInt(resMatch[1]);
            const currentH = parseInt(resMatch[2]);
            console.log('前置条件2：当前分辨率: ' + currentW + 'x' + currentH);
            if (currentW !== 1920 || currentH !== 1080) {
                // 获取显示器名称
                const displayMatch = currentRes.stdout.match(/^(\S+)\s+connected/);
                const displayName = displayMatch ? displayMatch[1] : '';
                if (displayName) {
                    console.log('前置条件2：尝试设置分辨率 ' + displayName + ' 为 1920x1080');
                    await system.exec('xrandr --output ' + displayName + ' --mode 1920x1080 2>/dev/null || true');
                    await sleep(2000);
                }
            }
        }
        // 验证分辨率
        const verifyRes = await system.exec('xrandr --current 2>/dev/null | grep " connected" | head -1');
        const verifyMatch = verifyRes.stdout.match(/(\d{3,5})x(\d{3,5})/);
        const SW = verifyMatch ? parseInt(verifyMatch[1]) : 1920;
        const SH = verifyMatch ? parseInt(verifyMatch[2]) : 1080;
        console.log('前置条件2：验证分辨率: ' + SW + 'x' + SH);
        assertTrue(SW === 1920 && SH === 1080, '前置条件2：分辨率应为1920x1080，实际为' + SW + 'x' + SH);

        // 基准分辨率与字号缩放率
        const BASE_W = 1920;
        const BASE_H = 1080;
        const scale = SH / BASE_H;
        console.log('字号缩放率 scale = ' + SH + '/' + BASE_H + ' = ' + scale.toFixed(4));

        // 工具函数：构建水印策略 JSON，density_grade 可变
        // 说明：format=2（倾斜显示），rotation_angle=-30
        const buildPolicy = (densityGrade) => {
            const obj = {
                status: true,
                font_size: 20,
                font_color: '#ff0000',
                font_name: 'CESI黑体',
                font_outline: true,
                transparency: 50,
                density_grade: densityGrade,
                format: 2,
                rotation_angle: -30,
                username_display: { status: true, content: 'uos', index: 1 },
                custom_display: { content: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaab', index: 2 },
                hostname_display: { status: true, content: 'uos123', index: 3 },
                terminal_alias_display: { status: true, content: 'terminal_name', index: 4 },
                ip_address_display: { status: true, content: '10.10.77.77', index: 5 },
                mac_address_display: { status: true, content: 'fe:b8:7f:3c:dc:cb', index: 6 },
                current_time_display: { status: true, index: 7 },
            };
            return JSON.stringify(obj);
        };

        // 工具函数：调用水印接口并确认状态生效
        const setWatermark = async (densityGrade, stepDesc) => {
            const policy = buildPolicy(densityGrade);
            await system.exec(`${qdbus} --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '${policy}'`);
            const statusRes = await system.exec(`${qdbus} com.deepin.watermark /com/deepin/watermark com.deepin.watermark.watermarkStatus 2>/dev/null`);
            console.log(stepDesc + '：水印状态: ' + statusRes.stdout.trim() + '（density_grade=' + densityGrade + '）');
            assertTrue(statusRes.stdout.trim() === 'true', stepDesc + '：水印状态未生效（watermarkStatus != true）');
        };

        // ===== 像素级密度校验工具函数 =====
        // 截取整屏
        const snap = async (path) => {
            await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${SW}x${SH} -i :0 -frames:v 1 ${path}`);
        };

        // 分析水印密度：红色像素占比法
        //
        // 水印渲染算法（交错砖块布局）：
        //   step_X = SW * density, step_Y = SH * density
        //   scale = SH / 1080  字号缩放率
        //   startX = step_X / 2, startY = step_Y / 2
        //   staggerOffset = step_X / 2  奇数行交错偏移
        //   偶数行: x = step_X/2 + col * step_X
        //   奇数行: x = step_X   + col * step_X
        //   y = step_Y/2 + row * step_Y
        //
        // 红色占比验证策略：
        // 密度等级增大 → 网格间距变大 → 水印瓦片数减少 → 红色占比降低
        // 注意：水印文字为多行文本块，在低密度时文字块远大于网格单元，
        //       导致大面积重叠，红色占比测量的是 UNION（并集）而非 SUM，
        //       验证策略为：红色占比单调递减 + 最小降幅阈值（10%）确保非噪声。
        //
        // 返回 { redRatio }
        const measureDensity = async (shotPath) => {
            const result = await system.exec(`python3 << 'PYEOF'
import subprocess, json

proc = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '${shotPath}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True)
data = proc.stdout

info = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', '${shotPath}'], capture_output=True, text=True)
parts = info.stdout.strip().split(',')
SW, SH = int(parts[0]), int(parts[1])
row_bytes = SW * 3

DS = 4
total_red = 0
total_px = 0
for y in range(0, SH, DS):
    base = y * row_bytes
    for x in range(0, SW, DS):
        idx = base + x * 3
        r, g, b = data[idx], data[idx+1], data[idx+2]
        total_px += 1
        if r > 60 and r >= g * 1.3 and r >= b * 1.1:
            total_red += 1
red_ratio = total_red / total_px if total_px > 0 else 0
print(json.dumps({'redRatio': round(red_ratio, 9)}))
PYEOF
`);
            const out = result.stdout.trim();
            const start = out.indexOf('{');
            const end = out.lastIndexOf('}');
            if (start < 0 || end <= start) throw new Error('像素分析失败: ' + result.stderr);
            return JSON.parse(out.substring(start, end + 1));
        };

        // ===== 步骤1：density_grade=5（5%密度） =====
        // 预期：水印水平显示；第一排坐标(0,0)；前后排错开宽高=96*54
        console.log('步骤1：调用水印接口，density_grade=5（5%密度）');
        await setWatermark(5, '步骤1');
        await agent.aiWaitFor('屏幕显示水印内容（不包括桌面右下角榫卯图标旁边的授权水印）', { timeout: 15000 });
        await sleep(1000);

        const shot1 = '/tmp/1939331_density5.png';
        await snap(shot1);
        const m1 = await measureDensity(shot1);
        console.log('步骤1：红色占比=' + m1.redRatio + '（density_grade=5）');
        // 断言水印可见（红色占比大于阈值）
        assertTrue(
            m1.redRatio > 0.005,
            '步骤1：红色占比' + m1.redRatio + '过低，水印可能未正常显示'
        );
        // AI 视觉断言：水印水平显示，内容正确
        await agent.aiAssert(
            '屏幕显示水印文字（不包括桌面右下角榫卯图标旁边的授权水印），水印文字内容包含"uos"和长字符串"a"开头的内容，水印文字呈倾斜30度排列覆盖桌面',
            '步骤1：density_grade=5 时水印倾斜显示异常'
        );
        await agent.logScreenshot('步骤1-density5');
        console.log('步骤1通过：水印密度为5%，红色占比符合预期');

        // ===== 步骤2：density_grade=10（10%密度） =====
        // 预期：水印水平显示；第一排坐标(0,0)；前后排错开宽高=192*108
        console.log('步骤2：调用水印接口，density_grade=10（10%密度）');
        await setWatermark(10, '步骤2');
        await agent.aiWaitFor('屏幕显示水印内容（不包括桌面右下角榫卯图标旁边的授权水印）', { timeout: 15000 });
        await sleep(1000);

        const shot2 = '/tmp/1939331_density10.png';
        await snap(shot2);
        const m2 = await measureDensity(shot2);
        console.log('步骤2：红色占比=' + m2.redRatio + '（density_grade=10）');
        // 断言水印可见
        assertTrue(
            m2.redRatio > 0.001,
            '步骤2：红色占比' + m2.redRatio + '过低，水印可能未正常显示'
        );
        // 断言红色占比递减（密度增大→瓦片数减少→红色占比降低）
        assertTrue(
            m2.redRatio < m1.redRatio,
            '步骤2：红色占比' + m2.redRatio + '应小于步骤1的' + m1.redRatio + '（密度增大，红色占比应降低）'
        );
        // 断言红色占比有显著下降（至少10%，排除噪声波动）
        const drop_5_10 = (1 - m2.redRatio / m1.redRatio);
        console.log('步骤2：红色占比降幅=' + (drop_5_10 * 100).toFixed(1) + '%（5%=' + m1.redRatio + ' → 10%=' + m2.redRatio + '）');
        assertTrue(
            drop_5_10 >= 0.10,
            '步骤2：红色占比降幅' + (drop_5_10 * 100).toFixed(1) + '%不足10%（5%=' + m1.redRatio + ' → 10%=' + m2.redRatio + '），密度变化未生效'
        );
        await agent.aiAssert(
            '屏幕显示水印文字（不包括桌面右下角榫卯图标旁边的授权水印），水印文字内容包含"uos"和长字符串"a"开头的内容，水印文字呈倾斜30度排列覆盖桌面',
            '步骤2：density_grade=10 时水印倾斜显示异常'
        );
        await agent.logScreenshot('步骤2-density10');
        console.log('步骤2通过：水印密度为10%，红色占比低于步骤1');

        // ===== 步骤3：density_grade=15（15%密度） =====
        // 预期：水印水平显示；第一排坐标(0,0)；前后排错开宽高=288*162
        console.log('步骤3：调用水印接口，density_grade=15（15%密度）');
        await setWatermark(15, '步骤3');
        await agent.aiWaitFor('屏幕显示水印内容（不包括桌面右下角榫卯图标旁边的授权水印）', { timeout: 15000 });
        await sleep(1000);

        const shot3 = '/tmp/1939331_density15.png';
        await snap(shot3);
        const m3 = await measureDensity(shot3);
        console.log('步骤3：红色占比=' + m3.redRatio + '（density_grade=15）');
        // 断言水印可见
        assertTrue(
            m3.redRatio > 0.0005,
            '步骤3：红色占比' + m3.redRatio + '过低，水印可能未正常显示'
        );
        // 断言红色占比递减
        assertTrue(
            m3.redRatio < m2.redRatio,
            '步骤3：红色占比' + m3.redRatio + '应小于步骤2的' + m2.redRatio + '（密度增大，红色占比应降低）'
        );
        // 断言红色占比有显著下降（至少10%，排除噪声波动）
        const drop_10_15 = (1 - m3.redRatio / m2.redRatio);
        console.log('步骤3：红色占比降幅=' + (drop_10_15 * 100).toFixed(1) + '%（10%=' + m2.redRatio + ' → 15%=' + m3.redRatio + '）');
        assertTrue(
            drop_10_15 >= 0.10,
            '步骤3：红色占比降幅' + (drop_10_15 * 100).toFixed(1) + '%不足10%（10%=' + m2.redRatio + ' → 15%=' + m3.redRatio + '），密度变化未生效'
        );
        await agent.aiAssert(
            '屏幕显示水印文字（不包括桌面右下角榫卯图标旁边的授权水印），水印文字内容包含"uos"和长字符串"a"开头的内容，水印文字呈倾斜30度排列覆盖桌面',
            '步骤3：density_grade=15 时水印倾斜显示异常'
        );
        await agent.logScreenshot('步骤3-density15');
        console.log('步骤3通过：水印密度为15%，红色占比低于步骤2');

        // ===== 交叉验证汇总 =====
        // 密度等级增大 → 网格间距变大 → 水印瓦片数减少 → 红色占比降低
        // 注意：因文字块重叠饱和效应，实际比值不等于理论 1/density^2
        console.log('交叉验证汇总：redRatio 5%=' + m1.redRatio + ' 10%=' + m2.redRatio + ' 15%=' + m3.redRatio);
        console.log('交叉验证汇总：降幅 5→10=' + ((1 - m2.redRatio/m1.redRatio) * 100).toFixed(1) + '%, 10→15=' + ((1 - m3.redRatio/m2.redRatio) * 100).toFixed(1) + '%, 5→15=' + ((1 - m3.redRatio/m1.redRatio) * 100).toFixed(1) + '%');
        assertTrue(
            m1.redRatio > m2.redRatio && m2.redRatio > m3.redRatio,
            '红色占比应随密度等级增大而递减：5%=' + m1.redRatio + ' > 10%=' + m2.redRatio + ' > 15%=' + m3.redRatio
        );

    }, { timeout: 1800000, tags: ['1939331', 'level2', 'professional_1060', 'screen_watermark'] });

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
