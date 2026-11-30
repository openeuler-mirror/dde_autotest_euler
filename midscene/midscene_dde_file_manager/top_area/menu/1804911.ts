/**
 * 用例 PMSID: 1804911
 * 用例标题: 不勾选【显示隐藏文件】-在保险箱内以“.”开头新建/重命名文件-弹窗提示-点击【隐藏】
 * 生成时间: 2026-10-27  10:00:00
 * 用例编写人: UT005160（蓝雁玲）
 */

const caseDir = process.env.TESTCASE_DIR;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const USER = process.env.TEST_USERNAME || 'uos';
const HOME = `/home/${USER}`;
const TEST_DIR = `${HOME}/menu1804911`;

describe('1804911-保险箱内点开头文件/文件夹的隐藏确认', () => {
    beforeAll(async ({ uos, env, agent, device, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await uos.showDesktop();
        const { clearEnvironment, rmVault, createNoPasswordVault } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await clearEnvironment(system);
        await rmVault(system);

        const prep = await system.exec(`rm -rf ${TEST_DIR}; mkdir -p ${TEST_DIR}; cd ${TEST_DIR}; ` +
            `printf 'p\\n' > norm_file.txt; mkdir -p norm_dir; ls -1A | tr '\\n' ' '`, 30000);
        console.log(`测试文件: ${((prep && prep.stdout) || '').trim()}`);
        console.log('创建透明加密保险箱');        
        await createNoPasswordVault(uos, env, agent, device, system);
        console.log('保险箱创建完成');
    });

    test('1804911-保险箱内以点开头新建/重命名的隐藏弹窗与结果', async ({ device, agent, uos, system }) => {

        /** 把文件管理器窗口激活到最前（第一次点击经常只被 X11 用来聚焦，菜单不会弹） */
        const focusFileManager = async () => {
            await system.exec('DISPLAY=:0 xdotool search --class "dde-file-manager" 2>/dev/null | tail -1 '
                + '| xargs -r xdotool windowactivate 2>/dev/null; true', 15000);
            await sleep(1000);
        };
        /**
         * 几何兜底：按窗口尺寸直接算出 ☰ 的位置点下去。
         *
         * 为什么需要：2026-11-03 10:15 那轮，模型把 ☰ 定位到了 (910,22) —— 屏幕 1920 宽，
         * 那是标签栏正中间，连点 3 次都没弹菜单（三次都偏，不是偶发）。从报告截图实测，
         * ☰ 实际在 (1689,76)，即窗口宽度的 0.879、高度的 0.070 处。
         * 所以 AI 两次不过就按这个比例直接点，绕开模型的定位不确定性。
         */
        const clickMenuByGeometry = async () => {
            const g = await system.exec('DISPLAY=:0 xdotool getactivewindow getwindowgeometry --shell', 15000);
            const txt = ((g && g.stdout) || '') + '';
            const num = (k) => {
                const m = txt.match(new RegExp(k + '=(-?\\d+)'));
                return m ? parseInt(m[1], 10) : NaN;
            };
            const X = num('X');
            const Y = num('Y');
            const W = num('WIDTH');
            const H = num('HEIGHT');
            if (![X, Y, W, H].every(Number.isFinite)) {
                console.log(`  - [主菜单] 拿不到窗口几何，跳过兜底（${txt.trim().replace(/\n/g, ' ')}）`);
                return false;
            }
            const mx = X + Math.round(W * 0.879);
            const my = Y + Math.round(H * 0.070);
            console.log(`  - [主菜单] 几何兜底点击 (${mx}, ${my})（窗口 ${X},${Y} ${W}x${H}）`);
            await system.exec(`DISPLAY=:0 xdotool mousemove ${mx} ${my}; sleep 0.3; xdotool click 1`, 15000);
            await sleep(2000);
            return agent.aiBoolean('文件管理器的主菜单已经展开：能看到"新建窗口""新建标签页"'
                + '"设置""主题""帮助""退出"这些菜单项，而不是只有三条横线图标');
        };

        /** 打开设置窗口 */
        const openSettings = async () => {
            await agent.aiTap('文件管理器窗口右上角的三条横线主菜单按钮', { deepThink: true });
            await agent.aiTap('主菜单中的"设置"');
            await sleep(2000);
        };

        /** 确保"显示隐藏文件"处于未勾选状态（读实际状态再决定是否点，避免拨反） */
        const ensureHiddenFilesOff = async () => {
            await openSettings();
            await agent.aiTap('设置窗口左侧导航中的"文件和目录"');

            const checked = await agent.aiBoolean('设置项"显示隐藏文件"左侧的复选框处于已勾选状态（方框内有勾）');
            if (checked) {
                await agent.aiTap('设置项"显示隐藏文件"左侧的复选框');
                await sleep(1500);
                await agent.aiAssert('设置项"显示隐藏文件"已切换为未勾选状态');
                console.log('已关闭"显示隐藏文件"');
            }
            else {
                console.log('"显示隐藏文件"本就是未勾选状态，无需改动');
            }
            await device.pressKey('Alt+F4');
        };
        /** 进入保险箱目录 */
        const enterVault = async () => {
            await agent.aiTap('文件管理器左侧边栏的"保险箱"');
            await sleep(3000);
            const inVault = await agent.aiBoolean('左侧边栏的"保险箱"处于选中高亮状态，右侧工作区显示的是保险箱目录的内容区'
                + '（即使内容为空、显示"文件夹为空"或"0 项"，也算已进入保险箱）');
            if (!inVault) {
                throw new Error('没能进入保险箱目录：左侧"保险箱"未高亮，或工作区不是保险箱内容区');
            }
            console.log('已进入保险箱（内容为空属正常，本次为新建保险箱）');
        };
        /** 当前是否有条目处于选中态（状态栏会显示"选中 1 个…"） */
        const hasSelection = async () => agent.aiBoolean(
            '文件管理器内容区里有条目处于选中状态：条目图标/名称外围有高亮选中框，'
            + '或者底部状态栏显示"选中 1 个…"这类文字；而不是内容区里所有条目都是未选中样式');

        const typeNameAndVerify = async (newName) => {
            await device.pressKey('ctrl+a'); // 编辑框里是全选文本；不在编辑态时只是全选条目，无害
            await sleep(400);
            // ⚠️ 第二个参数必须 false：自动回车 + 再补一次 Return 会把"隐藏"确认框的默认按钮按掉
            await device.typeText(newName);
            await sleep(1000);
            const key = newName.slice(0, Math.min(6, newName.length));
            const shown = await agent.aiBoolean(`内容区里某个条目的名称位置上正在显示以"${key}"开头的文字`
                + '（即重命名输入框里已经有新名字了；名字末尾可能被输入框宽度截断，截断不影响判断）');
            if (!shown) {
                await device.pressKey('Escape');
                await sleep(800);
            }
            return shown;
        };
        /**
         * 把"当前选中的条目"改名成 newName。
         * 触发方式：先直接输入（刚新建完的条目本来就在改名框里）→ 不行按 F2 → 再不行走右键菜单。
         * 走 F2/直接输入的原因见文件头 A 段：右键点条目的坐标经常偏到空白处。
         */
        const renameSelectedTo = async (newName, itemDescForFallback) => {
            let ok = await typeNameAndVerify(newName);
            if (!ok) {
                console.log('  [改名] 当前不在改名框，按 F2');
                await device.pressKey('F2');
                await sleep(1800);
                ok = await typeNameAndVerify(newName);
            }
            if (!ok) {
                console.log('  [改名] F2 未生效，回退右键菜单路径');
                if (!(await hasSelection())) {
                    throw new Error('当前没有任何条目处于选中态，F2 与右键都无从下手');
                }
                await agent.aiRightClick(itemDescForFallback);
                await sleep(2000);
                await agent.aiAssert('条目右键菜单已弹出，包含"重命名""删除""属性"等选项');
                await agent.aiTap('右键菜单中的"重命名"');
                await sleep(1800);
                ok = await typeNameAndVerify(newName);
            }
            if (!ok) {
                throw new Error(`没能把条目改名为 ${newName}（输入没有进入改名框）`);
            }
            await device.pressKey('Return');
            await sleep(2600);
        };
        /** 断言隐藏确认弹窗已弹出 */
        const assertHideDialog = async () => {
            await agent.aiAssert('弹出确认对话框，提示文字含义为"文件名以“.”开始将会隐藏此文件，请确认是否继续？"，' +
                '下方有两个按钮：红色的"隐藏"和"取消"');
        };
        /** 点弹窗里的【隐藏】 */
        const tapHide = async () => {
            await agent.aiTap('确认对话框中的"隐藏"按钮');
            await sleep(3000);
        };
        /** 点弹窗里的【取消】 */
        const tapCancel = async () => {
            await agent.aiTap('确认对话框中的"取消"按钮');
            await sleep(2500);
        };
        /** 内容区里能否看见以 "." 开头的条目 */
        const dotVisible = async () => agent.aiBoolean(
            '内容区列表里能看到名称以"."开头的条目（图标视图里文件名以圆点开头）');

        const assertNotVisible = async (name) => {
            await agent.aiAssert(`当前列表里看不到名为 ${name} 的条目（未开启"显示隐藏文件"时它应当被隐藏，`
                + '内容区可能显示"文件夹为空"或"0 项"，这都属于正常结果）');
        };

        const assertVisible = async (name) => {

            const prefix = name.slice(0, 12);
            await agent.aiAssert(`当前列表里能看到名称以 "${prefix}" 开头的条目`
                + '（图标视图下名字过长时中间会显示省略号，只要前缀对得上就算命中）');
        };

        const setHiddenShown = async (want, label) => {
            for (let i = 1; i <= 2; i++) {
                const cur = await dotVisible();
                if (cur === want) {
                    console.log(`  [隐藏项] ${label}：当前已是${want ? '显示' : '隐藏'}状态，无需切换`);
                    return;
                }
                console.log(`  [隐藏项] ${label}：按 Ctrl+H 切换（第 ${i} 次）`);
                await device.pressKey('ctrl+h');
                await sleep(2600);
            }
            const fin = await dotVisible();
            if (fin !== want) {
                throw new Error(`切换"显示隐藏文件"失败：期望${want ? '显示' : '隐藏'}以"."开头的条目，实际相反`);
            }
        };

        const openBlankContextMenu = async () => {
            for (let i = 1; i <= 3; i++) {
                await agent.aiTap('文件管理器的标题栏');
                await agent.aiRightClick('保险箱内容区里靠右下方的空白区域（避开正中的"文件夹为空"提示文字）');
                await sleep(2000);
                const opened = await agent.aiBoolean('内容区已弹出右键菜单，能看到"新建文件夹""新建文档""全选"'
                    + '"粘贴""刷新""属性"这些菜单项');
                if (opened) return;
                console.log(`  - [右键] 第 ${i} 次没弹出菜单，重试`);
                await device.pressKey('Escape');
                await sleep(700);
            }
            throw new Error('保险箱空白处的右键菜单打不开（已重试 3 次）');
        };

        const clickByLocate = async (desc, label) => {
            const loc = await agent.aiLocate(desc);
            const c = (loc && loc.center) || null;
            let cx = c ? Number(Array.isArray(c) ? c[0] : c.x) : NaN;
            let cy = c ? Number(Array.isArray(c) ? c[1] : c.y) : NaN;
            if (!Number.isFinite(cx) || !Number.isFinite(cy)) {
                const r = (loc && loc.rect) || {};
                const left = Number(r.left !== undefined ? r.left : r.x);
                const top = Number(r.top !== undefined ? r.top : r.y);
                cx = left + Number(r.width) / 2;
                cy = top + Number(r.height) / 2;
            }
            if (!Number.isFinite(cx) || !Number.isFinite(cy)) {
                throw new Error(`定位失败：${label}（aiLocate 未返回可用坐标）`);
            }
            console.log(`  [点击] ${label} -> (${Math.round(cx)}, ${Math.round(cy)})`);
            await system.exec(`xdotool mousemove ${Math.round(cx)} ${Math.round(cy)}; sleep 0.4; ` +
                `xdotool click 1; true`, 20000);
            await sleep(1500);
        };
  
        const createEntry = async (kind) => {
            const isFile = kind === 'file';
            const existsDesc = isFile
                ? '保险箱内容区里已经出现一个新的文本文档条目：名称为"新建文本文档"（可能带 .txt 后缀或 (1) 这样的重名序号），'
                    + '或者正显示为一个等待输入名字的文本文档图标'
                : '保险箱内容区里已经出现一个名为"新建文件夹"（可能带 (1) 之类重名序号）的文件夹条目，'
                    + '或者正显示为一个等待输入名字的文件夹图标';
            for (let attempt = 1; attempt <= 2; attempt++) {
                console.log(`  [新建] 第 ${attempt} 次尝试新建${isFile ? '文本文档' : '文件夹'}`);
                await openBlankContextMenu();
                if (isFile) {
                    // 子菜单必须先 hover 才稳定展开，直接点击一级项有时不展开
                    await agent.aiHover('右键菜单中的"新建文档"（该行右侧带箭头）');
                    await sleep(1200);
                    await agent.aiWaitFor('"新建文档"的二级子菜单已展开，能看到"办公文档""电子表格""演示文档""文本文档"等条目、'
                        + '以及下方 WPS 相关的几个条目', { timeoutMs: 15000 });
                    await clickByLocate('"新建文档"二级子菜单里的"文本文档"这一项', '子菜单-文本文档');
                }
                else {
                    await clickByLocate('右键菜单里的"新建文件夹"这一项', '右键菜单-新建文件夹');
                }
                await sleep(2200);
                const ok = await agent.aiBoolean(existsDesc);
                if (ok) {
                    console.log(`  [新建] 成功建出${isFile ? '文本文档' : '文件夹'}`);
                    return;
                }
                console.log('  - 本轮没建出条目，重试');
                await device.pressKey('Escape');
                await sleep(800);
            }
            throw new Error(`在保险箱内新建${isFile ? '文本文档' : '文件夹'}失败（已重试 2 次）`);
        };

        console.log('===== 前置：关闭"显示隐藏文件"，进入保险箱 =====');
        await uos.openApp('文件管理器', 3000, 20000, true);
        await ensureHiddenFilesOff();
        await enterVault();

        console.log('===== 步骤1：以"."开头新建文件 → 弹窗（先点取消，再点隐藏）=====');
        await createEntry('file');
        // 1a. 反向分支：先改名成点开头，但点【取消】，名字应保持原样、条目仍可见
        await renameSelectedTo('.k1.txt', '保险箱工作区里名称以"新建"开头的文本文档');
        await assertHideDialog();
        await tapCancel();
        await agent.aiAssert('点击取消后弹窗已关闭，列表中原条目的名称仍是"新建文本文档"这类默认名，'
            + '没有被改成 .k1.txt，条目也仍然可见（未隐藏）');
        console.log('反向分支通过：点取消不隐藏，命名未生效');
        // 1b. 正向分支：再改一次，这次点【隐藏】
        await renameSelectedTo('.h1.txt', '保险箱工作区里名称以"新建"开头的文本文档');
        await assertHideDialog();
        await tapHide();
        await assertNotVisible('.h1.txt');
        await setHiddenShown(true, '步骤1 显示');
        await assertVisible('.h1.txt');
        await setHiddenShown(false, '步骤1 复位');
        console.log('预期1 通过：新建点开头文件被隐藏，Ctrl+H 后可见');

        console.log('===== 步骤2：以"."开头新建文件夹 → 弹窗 → 点隐藏 =====');
        await createEntry('dir');
        await renameSelectedTo('.h2', '保险箱工作区里名为"新建文件夹"的文件夹');
        await assertHideDialog();
        await tapHide();
        await assertNotVisible('.h2');
        await setHiddenShown(true, '步骤2 显示');
        await assertVisible('.h2');
        await setHiddenShown(false, '步骤2 复位');
        console.log('预期2 通过：新建点开头文件夹被隐藏，Ctrl+H 后可见');

        console.log('===== 步骤3：把已有文件重命名为"."开头 → 弹窗 → 点隐藏 =====');
        await createEntry('file');
        await renameSelectedTo('tf.txt', '保险箱工作区里名称以"新建"开头的文本文档');
        await sleep(1200);
        await renameSelectedTo('.h3.txt', '保险箱内名为 tf.txt 的文本文档');
        await assertHideDialog();
        await tapHide();
        await assertNotVisible('tf.txt');
        await assertNotVisible('.h3.txt');
        await setHiddenShown(true, '步骤3 显示');
        await assertVisible('.h3.txt');
        await setHiddenShown(false, '步骤3 复位');
        console.log('预期3 通过：重命名为点开头的文件被隐藏，Ctrl+H 后可见');

        console.log('===== 步骤4：把已有文件夹重命名为"."开头 → 弹窗 → 点隐藏 =====');
        await createEntry('dir');
        await renameSelectedTo('tdir', '保险箱工作区里名为"新建文件夹"的文件夹');
        await sleep(1200);
        await renameSelectedTo('.h4', '保险箱内名为 tdir 的文件夹');
        await assertHideDialog();
        await tapHide();
        await assertNotVisible('tdir');
        await assertNotVisible('.h4');
        await setHiddenShown(true, '步骤4 显示');
        await assertVisible('.h4');
        console.log('预期4 通过：重命名为点开头的文件夹被隐藏，Ctrl+H 后可见');
        console.log('===== 测试结束 =====');
    }, { timeout: 1800000, tags: ['1804911', 'level3', 'menu', 'DITT', 'lanyanling'] });

    afterEach(async ({ device, system }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.pressKey('Escape');
    });
    afterAll(async ({ uos, system }) => {
        console.log('5. afterAll: 清理测试套件');
        const { clearEnvironment, rmVault } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await system.exec(`rm -rf ${TEST_DIR} 2>/dev/null; true`, 30000);
        await system.exec("kill -TERM $(pidof dde-file-manager)");
        await rmVault(system);
    });
});