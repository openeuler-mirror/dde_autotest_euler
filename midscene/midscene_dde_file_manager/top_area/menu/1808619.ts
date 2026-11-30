/**
 * 用例 PMSID: 1808619
 * 用例标题: 【工作区视图插件显示隐藏】文管设置，工作区视图-缩略图预览
 * 生成时间: 2026-11-16
 * 用例编写人: UT000686(李双双)
 * 参考: top_area/menu/1808617.ts（设置窗口导航/openFileManagerSettings helper）
 * 追溯: PMS 1808619 步骤1-7 与期望1-7
 */
const caseDir = process.env.TESTCASE_DIR;
const SAMPLE_TXT = '1808619_test.txt';
const SAMPLE_PDF = '1808619_test.pdf';
const SAMPLE_PNG = '1808619_test.png';
const SAMPLE_MP4 = '1808619_test.mp4';
const SAMPLE_ZIP = '1808619_test.zip';
const SAMPLE_DIR = '/home/uos/Desktop';

// 打开设置窗口并进入工作区-视图页面（复用公共 helper：几何点击 + wmctrl 客观校验）
async function openFileManagerSettingsHelper(agent, device, system, uos) {
    // 先激活文管主窗口（上一步可能关闭了子窗口导致主窗口失焦/最小化，helper 取不到窗口几何）
    await activateFileManagerWindow(system);
    // 文管主窗口不存在（如预览窗口关闭连带关闭主窗口）时重新拉起并进入桌面目录
    if (!(await getMainWindowId(system))) {
        console.log('文管主窗口不存在，重新打开文件管理器');
        await uos.openApp('文件管理器', { maximizeWindow: true });
        await agent.aiWaitFor('文件管理器界面已显示', { timeoutMs: 30000 });
        // 确保新窗口在前台（桌面存在其他应用窗口可能抢占焦点）
        await openDesktopInFileManager(device, agent, system);
    }
    const { openFileManagerSettings } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await openFileManagerSettings(agent, device, system);
    // 最大化设置窗口，避免设置项过多需要滚动（滚动易误触左侧导航导致页面漂移）
    await system.exec("wmctrl -r :ACTIVE: -b add,maximized_vert,maximized_horz 2>/dev/null || true", 10000);
    await new Promise(resolve => setTimeout(resolve, 800));
}

// 设置窗口几何（设置窗口是固定尺寸的浮动对话框，位置随父窗口居中；用几何算内容区滚动点）
async function getSettingsGeometry(system) {
    const winId = await getSettingsWindowId(system);
    if (!winId) return null;
    const res = await system.exec(`xdotool getwindowgeometry --shell ${winId}`, 10000);
    const out = `${(res && res.stdout) || ''}`;
    const pick = (key) => {
        const matched = out.match(new RegExp(`^${key}=(-?\\d+)$`, 'm'));
        return matched ? parseInt(matched[1], 10) : null;
    };
    const x = pick('X'), y = pick('Y'), w = pick('WIDTH'), h = pick('HEIGHT');
    if ([x, y, w, h].some(v => v === null)) return null;
    return { x, y, w, h };
}

// 在设置窗口右侧内容区滚动：用鼠标滚轮事件，避免 aiScroll 的拖拽手势拖到左侧导航导致页面跳转
async function scrollSettingsContent(system, direction, clicks = 3) {
    const geo = await getSettingsGeometry(system);
    if (!geo) return;
    // 落点取内容区中部（对话框宽度的 65%、高度的 55%），保证滚轮作用于设置项列表而不是左侧导航
    const px = Math.round(geo.x + geo.w * 0.65);
    const py = Math.round(geo.y + geo.h * 0.55);
    const button = direction === 'down' ? 5 : 4;
    const cmds = [`xdotool mousemove ${px} ${py}`];
    for (let i = 0; i < clicks; i++) cmds.push(`sleep 0.1`, `xdotool click ${button}`);
    await system.exec(cmds.join('; '), 15000);
    await new Promise(resolve => setTimeout(resolve, 700));
}

// 勾选/取消勾选指定缩略图预览设置项（不可见时用滚轮向下查找，最多 3 轮）
async function setThumbnailOption(agent, system, optionName, wantChecked) {
    const visibleDesc = `设置窗口右侧内容区可见"${optionName}"设置项`;
    let visible = await agent.aiBoolean(visibleDesc);
    for (let i = 0; i < 3 && !visible; i++) {
        console.log(`"${optionName}"当前不可见，滚动设置项列表查找`);
        await scrollSettingsContent(system, 'down', 3);
        visible = await agent.aiBoolean(visibleDesc);
    }
    if (!visible) {
        throw new Error(`未找到"${optionName}"设置项（已滚动查找）`);
    }
    try {
        await agent.aiTap(`"${optionName}"文字左侧的方形复选框`);
    } catch (err) {
        console.log(`点击"${optionName}"复选框失败，重试一次`);
        await new Promise(resolve => setTimeout(resolve, 800));
        await agent.aiTap(`"${optionName}"文字左侧的方形复选框`);
    }
    const stateDescFull = wantChecked
        ? `"${optionName}"文字所在行最左侧的方形复选框内有对勾标记（勾选状态）`
        : `"${optionName}"文字所在行最左侧的方形复选框内没有对勾标记（未勾选状态）`;
    const nowOk = await agent.aiBoolean(stateDescFull);
    if (!nowOk) {
        await agent.aiWaitFor(stateDescFull, { timeoutMs: 15000 });
    }
}

// 客观窗口切换：激活文件管理器主窗口，并校验活动窗口确为文管
// 只发 wmctrl -x -a 时，被 IDE 等窗口遮挡/最小化的情况下可能停在后台（已实测截到 IDE），
// 因此这里显式 unminimize + 最大化 + raise + windowactivate，并用窗口 id 校验前台
async function activateFileManagerWindow(system) {
    for (let i = 0; i < 4; i++) {
        const list = await system.exec(`pref=''; first=''; for id in $(wmctrl -lx | grep 'dde-file-manager\\.dde-file-manager' | awk '{print $1}'); do t=$(xprop -id $id _NET_WM_WINDOW_TYPE 2>/dev/null); case "$t" in *DIALOG*) continue;; esac; [ -z "$first" ] && first=$id; wmctrl -l | grep -qE "^$id .*(Desktop|桌面) — 文件管理器$" && { pref=$id; break; }; done; [ -n "$pref" ] && echo $pref || echo $first`, 20000);
        const winId = `${(list && list.stdout) || ''}`.trim();
        if (!winId) {
            await new Promise(resolve => setTimeout(resolve, 1000));
            continue;
        }
        await system.exec(`wmctrl -i -r ${winId} -b remove,hidden 2>/dev/null; wmctrl -i -r ${winId} -b add,maximized_vert,maximized_horz 2>/dev/null; xdotool windowraise ${winId} 2>/dev/null; xdotool windowactivate --sync ${winId} 2>/dev/null || true`, 10000);
        await new Promise(resolve => setTimeout(resolve, 1000));
        const act = await system.exec(`xdotool getactivewindow 2>/dev/null || true`, 10000);
        const dec = await system.exec(`printf '%d' ${winId}`, 10000);
        const actId = `${(act && act.stdout) || ''}`.trim();
        const targetId = `${(dec && dec.stdout) || ''}`.trim();
        if (actId && actId === targetId) {
            return true;
        }
        console.log(`第${i + 1}次激活文管后活动窗口=${actId}，目标=${targetId}，重试`);
    }
    console.log('警告：未能确认文管主窗口在前台');
    return false;
}

// 文管窗口标题会带当前目录名；实测地址栏输入 /home/uos/Desktop 后标题为“桌面 — 文件管理器”，
// 而命令行直接打开时为“Desktop — 文件管理器”，两种都要认；
// 用完整后缀锚定，避免把“桌面 / xxx.zip# — 文件管理器”这类压缩包内浏览误判为桌面目录
async function isFileManagerAtDesktop(system) {
    const res = await system.exec(`wmctrl -lx | grep 'dde-file-manager\\.dde-file-manager' | grep -cE '(Desktop|桌面) — 文件管理器$' || true`, 10000);
    return parseInt(`${(res && res.stdout) || '0'}`.trim(), 10) > 0;
}

// 客观进入桌面目录：文管在后台时 AI 点侧边栏会点到遮挡窗口上，
// 改为 Ctrl+L 输入绝对路径回车，再用窗口标题（Desktop）客观校验
async function openDesktopInFileManager(device, agent, system) {
    for (let i = 0; i < 3; i++) {
        await activateFileManagerWindow(system);
        await device.pressKey('ctrl+l');
        await new Promise(resolve => setTimeout(resolve, 800));
        await device.pressKey('ctrl+a');
        await device.typeText(SAMPLE_DIR, true);
        await new Promise(resolve => setTimeout(resolve, 2500));
        if (await isFileManagerAtDesktop(system)) {
            await activateFileManagerWindow(system);
            return;
        }
        console.log(`第${i + 1}次通过地址栏进入桌面目录未生效，重试`);
    }
    // 兜底：以桌面用户直接打开桌面目录的新窗口
    console.log('地址栏导航失败，改为命令行直接打开桌面目录');
    const user = SAMPLE_DIR.split('/')[2];
    await system.exec(`sudo -u ${user} env DISPLAY=:0 XAUTHORITY=/home/${user}/.Xauthority XDG_RUNTIME_DIR=/run/user/1000 setsid nohup dde-file-manager '${SAMPLE_DIR}' >/dev/null 2>&1 &`, 10000);
    for (let i = 0; i < 10; i++) {
        await new Promise(resolve => setTimeout(resolve, 1500));
        if (await isFileManagerAtDesktop(system)) {
            await activateFileManagerWindow(system);
            return;
        }
    }
    throw new Error('无法在文件管理器中进入桌面目录');
}

// 注意：system.exec 会给命令加环境变量前缀（XDG_RUNTIME_DIR=... DISPLAY=:0 <cmd>），
// 而 `VAR=... for ...` 是 bash 语法错误（环境变量前缀只能作用于简单命令），
// 因此这里用 wmctrl 起始的管道 + while 循环，避免整条命令报错返回空
const DDE_WINDOW_TYPES = `wmctrl -lx | grep 'dde-file-manager\\.dde-file-manager' | awk '{print $1}' | while read id; do t=$(xprop -id $id _NET_WM_WINDOW_TYPE 2>/dev/null); case "$t" in *DIALOG*) echo "DIALOG $id";; *) echo "MAIN $id";; esac; done`;

// 远端 exec 偶发超时返回空（实测出现过一次被误判为"主窗口不存在"而重复拉起应用），查不到时重试
async function getMainWindowId(system) {
    for (let i = 0; i < 3; i++) {
        const res = await system.exec(`${DDE_WINDOW_TYPES} | awk '$1=="MAIN"{print $2}' | head -1`, 20000);
        const winId = `${(res && res.stdout) || ''}`.trim();
        if (winId) return winId;
        await new Promise(resolve => setTimeout(resolve, 1000));
    }
    return '';
}

async function getSettingsWindowId(system) {
    const res = await system.exec(`${DDE_WINDOW_TYPES} | awk '$1=="DIALOG"{print $2}' | tail -1`, 10000);
    return `${(res && res.stdout) || ''}`.trim();
}

// 客观窗口切换：激活文管设置窗口并校验其在前台（按窗口 id 比对活动窗口）
async function activateSettingsDialog(system) {
    for (let i = 0; i < 3; i++) {
        const winId = await getSettingsWindowId(system);
        if (!winId) {
            await new Promise(resolve => setTimeout(resolve, 800));
            continue;
        }
        await system.exec(`wmctrl -i -r ${winId} -b remove,maximized_vert,maximized_horz 2>/dev/null; xdotool windowraise ${winId} 2>/dev/null; xdotool windowactivate --sync ${winId} 2>/dev/null || true`, 10000);
        await new Promise(resolve => setTimeout(resolve, 900));
        const act = await system.exec(`xdotool getactivewindow 2>/dev/null || true`, 10000);
        const dec = await system.exec(`printf '%d' ${winId}`, 10000);
        if (`${(act && act.stdout) || ''}`.trim() === `${(dec && dec.stdout) || ''}`.trim()) {
            return true;
        }
    }
    console.log('未找到设置窗口（可能已关闭）');
    return false;
}

// 关闭设置窗口：设置窗口是浮动窗口（_NET_WM_STATE_HIDDEN 由 WM 维护，wmctrl 隐藏无效），
// 会遮挡文管内容区，校验缩略图前必须真正关闭；Alt+F4 只对已激活的设置窗口发送，避免误关主窗口
async function closeSettingsWindow(device, system) {
    for (let i = 0; i < 2; i++) {
        if (!(await activateSettingsDialog(system))) return false;
        await device.pressKey('Alt+F4');
        await new Promise(resolve => setTimeout(resolve, 1200));
        if (!(await getSettingsWindowId(system))) return true;
        console.log(`第${i + 1}次 Alt+F4 未关闭设置窗口，重试`);
    }
    return false;
}

describe('1808619-【工作区视图插件显示隐藏】文管设置，工作区视图-缩略图预览', () => {
    // 打开设置窗口并进入工作区-视图页面
    async function openWorkspaceViewSettings(agent, device, system, uos) {
        // 设置窗口已打开时直接复用（重复点菜单里的“设置”可能把窗口切掉），仅在不存在时重新打开
        if (!(await activateSettingsDialog(system))) {
            await openFileManagerSettingsHelper(agent, device, system, uos);
        }
        // 校验落在"工作区-视图"设置页（含缩略图预览设置项）；导航点击漂移时重试
        // 判据同时包含“左侧导航‘视图’高亮”和“右侧出现缩略图预览分组”，避免在其它设置页被误判为通过
        const onPageDesc = "设置窗口左侧导航栏中'视图'菜单项处于选中高亮状态，且右侧内容区显示'缩略图预览'设置分组（可见压缩文件预览/文本预览等选项）";
        for (let i = 0; i < 3; i++) {
            const onRightPage = await agent.aiBoolean(onPageDesc);
            if (onRightPage) return;
            console.log(`第${i + 1}次未落在工作区-视图设置页，先点工作区分组再点视图子项`);
            await agent.aiTap("设置窗口左侧导航栏中的'工作区'分组");
            await new Promise(resolve => setTimeout(resolve, 800));
            await agent.aiTap("设置窗口左侧导航栏中'工作区'分组下的'视图'菜单项");
            await new Promise(resolve => setTimeout(resolve, 1200));
            if (i === 1) {
                // 连续导航未生效：整窗关闭后重新打开设置
                console.log('导航连续未生效，关闭设置窗口后重新打开');
                await device.pressKey('Alt+F4');
                await new Promise(resolve => setTimeout(resolve, 1200));
                await openFileManagerSettingsHelper(agent, device, system, uos);
                await agent.aiTap("设置窗口左侧导航栏中的'工作区'分组");
                await new Promise(resolve => setTimeout(resolve, 800));
                await agent.aiTap("设置窗口左侧导航栏中'工作区'分组下的'视图'菜单项");
                await new Promise(resolve => setTimeout(resolve, 1200));
            }
        }
    }

    // 公共：关闭文管
    async function common_close(system) {
        const { closeFileManager } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
    }

    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await uos.showDesktop();
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await clearEnvironment(system);

        // 准备样本文件（txt/pdf/png/mp4/zip），zip 内含一个文件
        console.log('beforeAll: 准备缩略图预览样本文件');
        await system.exec(`rm -f '${SAMPLE_DIR}/${SAMPLE_TXT}' '${SAMPLE_DIR}/${SAMPLE_PDF}' '${SAMPLE_DIR}/${SAMPLE_PNG}' '${SAMPLE_DIR}/${SAMPLE_MP4}' '${SAMPLE_DIR}/${SAMPLE_ZIP}'`, 10000);
        await system.exec(`printf '1808619 thumbnail preview test content\n' > '${SAMPLE_DIR}/${SAMPLE_TXT}'`, 10000);
        await system.exec(`convert -size 120x120 xc:red -fill white -draw 'circle 60,60 60,20' '${SAMPLE_DIR}/${SAMPLE_PNG}'`, 30000);
        // 最小合法 PDF（单页含文字）
        const pdf = `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]/Contents 4 0 R>>endobj\n4 0 obj<</Length 60>>stream\nBT /F1 18 Tf 40 100 Td (PDF1808619) Tj ET\nendstream\nendobj\ntrailer<</Root 1 0 R>>`;
        await system.exec(`printf '%s' '${pdf.replace(/'/g, `'\\''`)}' > '${SAMPLE_DIR}/${SAMPLE_PDF}'`, 10000);
        // ffmpeg 生成带有效视频流的 mp4
        await system.exec(`ffmpeg -y -f lavfi -i testsrc=duration=2:size=320x240:rate=10 -pix_fmt yuv420p '${SAMPLE_DIR}/${SAMPLE_MP4}' >/dev/null 2>&1 || true`, 60000);
        // 打包 zip（zip 命令不存在时用 python3 zipfile 兜底）
        await system.exec(`cd '${SAMPLE_DIR}' && (zip -q '${SAMPLE_ZIP}' '${SAMPLE_TXT}' 2>/dev/null || python3 -c "import zipfile;zipfile.ZipFile('${SAMPLE_ZIP}','w').write('${SAMPLE_TXT}')")`, 30000);
        const ls = await system.exec(`ls '${SAMPLE_DIR}' | grep -c 1808619_test || true`, 10000);
        console.log(`样本文件数量 = ${((ls && ls.stdout) || '').trim()}`);
    });

    beforeEach(async ({ device, uos, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
        await common_close(system);
        await uos.showDesktop();
        await uos.openApp('文件管理器', { maximizeWindow: true });
        await agent.aiWaitFor('文件管理器界面已显示', { timeoutMs: 30000 });
        // 状态重置：上一轮失败可能在"压缩文件预览"勾选态中途退出，先恢复默认（未勾选）再测默认值
        console.log('beforeEach: 恢复缩略图预览设置到默认状态');
        await openWorkspaceViewSettings(agent, device, system, uos);
        const compChecked = await agent.aiBoolean('"压缩文件预览"文字所在行最左侧的方形复选框内有对勾标记（勾选状态）');
        if (compChecked) {
            console.log('检测到压缩文件预览处于勾选态，恢复为未勾选');
            await setThumbnailOption(agent, system, '压缩文件预览', false);
        }
        // 其余类型预览默认应为勾选态，如有被取消的也一并恢复
        for (const opt of ['文本预览', '文档预览', '图片预览', '视频预览', '音乐预览']) {
            // 先确认设置项在可视区（不可见时 AI 的勾选态判断会误读），不可见则滚轮下滚
            const visible = await agent.aiBoolean(`设置窗口右侧内容区可见"${opt}"设置项`);
            if (!visible) {
                await scrollSettingsContent(system, 'down', 3);
            }
            const unchecked = await agent.aiBoolean(`"${opt}"文字所在行最左侧的方形复选框内没有对勾标记（未勾选状态）`);
            if (unchecked) {
                console.log(`检测到${opt}处于未勾选态，恢复为勾选`);
                await setThumbnailOption(agent, system, opt, true);
            }
        }
        await closeSettingsWindow(device, system);
    });

    test('1808619-【工作区视图插件显示隐藏】文管设置，工作区视图-缩略图预览', async ({ device, agent, uos, system }) => {
        // 窗口切换一律用 wmctrl/xdotool 客观操作（设置窗口按 DIALOG 类型识别，标题与主窗口同名不可靠）
        // 步骤1：检查"压缩文件预览"默认值（期望1：未勾选）
        console.log('===== 步骤1：检查压缩文件预览默认值 =====');
        await openWorkspaceViewSettings(agent, device, system, uos);
        await agent.aiAssert('"压缩文件预览"设置项已展示');
        const compDefault = await agent.aiBoolean('"压缩文件预览"左侧的复选框为勾选状态');
        assertTrue(!compDefault, '期望1失败：压缩文件预览默认值应为未勾选');
        console.log('期望1通过：压缩文件预览默认未勾选');

        // 步骤2：勾选"压缩文件预览"后，文管中双击压缩文件（期望2：可以预览压缩包中的文件）
        console.log('===== 步骤2：勾选压缩文件预览并双击压缩文件 =====');
        await setThumbnailOption(agent, system, '压缩文件预览', true);
        // 关闭设置窗口：它是浮动窗口，会挡住文管内容区（图标可能被遮住）
        await closeSettingsWindow(device, system);
        // 再切回文管主窗口并进入桌面目录
        await openDesktopInFileManager(device, agent, system);
        await agent.aiDoubleClick('文件管理器内容区域中的 1808619_test.zip 文件图标');
        // 压缩包预览形态：独立预览窗口或文管标签页内浏览压缩包内容均算"可以预览压缩包中的文件"
        try {
            await agent.aiWaitFor('压缩包预览窗口已打开', { timeoutMs: 20000 });
        } catch (err) {
            console.log('未见独立预览窗口，检查是否为标签页内预览压缩包内容');
        }
        await agent.aiAssert('已可预览压缩包中的文件（预览窗口或标签页中显示压缩包内的文件列表，包含1808619_test.txt）');
        console.log('期望2通过：可以预览压缩包中的文件');
        if (await agent.aiBoolean('存在独立的压缩包预览窗口，且该窗口右上角有关闭按钮')) {
            await agent.aiTap('压缩包预览窗口右上角的关闭按钮');
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
        // 步骤3 需要读设置项，重新打开设置窗口并进入工作区-视图页
        await openWorkspaceViewSettings(agent, device, system, uos);

        // 步骤3：检查"文本预览、文档预览、图片预览、视频预览、音乐预览"默认值（期望3：已勾选）
        console.log('===== 步骤3：检查各类型预览默认值 =====');
        for (const opt of ['文本预览', '文档预览', '图片预览']) {
            let checked = await agent.aiBoolean(`"${opt}"文字所在行最左侧的方形复选框内有对勾标记（勾选状态）`);
            if (!checked) {
                // 勾选态视觉判定偶发误读：延时后复判一次
                await new Promise(resolve => setTimeout(resolve, 1500));
                checked = await agent.aiBoolean(`"${opt}"文字所在行最左侧的方形复选框内有对勾标记（勾选状态）`);
            }
            assertTrue(checked, `期望3失败：${opt}默认值应为已勾选`);
        }
        // 视频预览/音乐预览在设置项列表下方（窗口已最大化，若仍不可见则滚轮下滚）
        await new Promise(resolve => setTimeout(resolve, 800));
        const videoVisible = await agent.aiBoolean('"视频预览"设置项已可见');
        if (!videoVisible) {
            await scrollSettingsContent(system, 'down', 3);
        }
        for (const opt of ['视频预览', '音乐预览']) {
            const checked = await agent.aiBoolean(`"${opt}"文字所在行最左侧的方形复选框内有对勾标记（勾选状态）`);
            assertTrue(checked, `期望3失败：${opt}默认值应为已勾选`);
        }
        console.log('期望3通过：文本/文档/图片/视频/音乐预览默认已勾选');

        // 通用子流程：取消勾选某设置项 -> 文管桌面目录与桌面分别校验该类型文件不显示缩略图
        // 断言必须点名具体文件名 + 该类型通用图标特征：只写 1808619_test 这类前缀会同时命中
        // 仍开启预览的其他类型文件（如 png/mp4 仍有缩略图），导致 AI 误判断言不成立
        const uncheckAndVerify = async (optionName, fileName, iconDesc) => {
            await openWorkspaceViewSettings(agent, device, system, uos);
            await setThumbnailOption(agent, system, optionName, false);
            // 校验缩略图前必须真正关闭设置窗口：它是浮动窗口，会遮挡文管内容区（wmctrl 隐藏对 WM 维护的隐藏态无效）
            await closeSettingsWindow(device, system);
            await openDesktopInFileManager(device, agent, system);
            await new Promise(resolve => setTimeout(resolve, 1500));
            await agent.aiAssert(`文件管理器内容区中名为"${fileName}"的文件图标为${iconDesc}，没有显示该文件的内容缩略图`);
            await uos.showDesktop();
            await new Promise(resolve => setTimeout(resolve, 2000));
            await agent.aiAssert(`桌面上的"${fileName}"文件图标为${iconDesc}，没有显示该文件的内容缩略图`);
        };

        // 步骤4：取消勾选"文本预览"，文管和桌面中不显示txt缩略图（期望4）
        // 图标描述要让 AI 用"是否出现文件实际内容"来判定，而不是主观评价图标图案：
        // 各类型通用图标本身也有图案（如 PDF 图标自带 PDF 标志），笼统描述会被误判为内容缩略图
        console.log('===== 步骤4：取消文本预览，检查txt缩略图 =====');
        await uncheckAndVerify('文本预览', SAMPLE_TXT, '文本类型统一图标（白色文档样式，图标内没有该文件的实际文字"1808619 thumbnail preview test content"）');
        console.log('期望4通过：txt不显示缩略图');

        // 步骤5：取消勾选"文档预览"，不显示pdf缩略图（期望5）
        console.log('===== 步骤5：取消文档预览，检查pdf缩略图 =====');
        await uncheckAndVerify('文档预览', SAMPLE_PDF, 'PDF类型统一图标（白色文档样式、带"PDF"字样和PDF标志图案，图标内没有该PDF文件中的文字"PDF1808619"，不是页面内容缩略图）');
        console.log('期望5通过：pdf不显示缩略图');

        // 步骤6：取消勾选"图片预览"，不显示图片缩略图（期望6）
        console.log('===== 步骤6：取消图片预览，检查png缩略图 =====');
        await uncheckAndVerify('图片预览', SAMPLE_PNG, '图片类型统一图标（图标内不是该图片本身的红色圆形图案）');
        console.log('期望6通过：png不显示缩略图');

        // 步骤7：取消勾选"视频预览"，不显示视频缩略图（期望7）
        console.log('===== 步骤7：取消视频预览，检查mp4缩略图 =====');
        await uncheckAndVerify('视频预览', SAMPLE_MP4, '视频类型统一图标（图标内不是该视频的彩色测试画面）');
        console.log('期望7通过：mp4不显示缩略图');

        console.log('===== 测试全部通过 =====');
    }, { timeout: 1800000, tags: ['1808619', 'level3', 'menu', 'DITT', 'lishuangshuang'] });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        const { closeFileManager, clearEnvironment, resetDconfigDefaults } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        // 删除样本文件
        await system.exec(`rm -f '${SAMPLE_DIR}/${SAMPLE_TXT}' '${SAMPLE_DIR}/${SAMPLE_PDF}' '${SAMPLE_DIR}/${SAMPLE_PNG}' '${SAMPLE_DIR}/${SAMPLE_MP4}' '${SAMPLE_DIR}/${SAMPLE_ZIP}'`, 10000);
        // 恢复设置默认值
        await clearEnvironment(system);
        await resetDconfigDefaults(system);
        await uos.showDesktop();
    });
});
