// @ts-nocheck

/**
 * 用例 PMSID: 1810283
 * 用例标题: 不勾选【显示隐藏文件】-在桌面以“.”开头新建/重命名文件-弹窗提示-英文文案
 * 生成时间: 2026-10-22
 * 用例编写人: UT005045(许琪)
 */

const caseDir = process.env.TESTCASE_DIR;
const userName = process.env.TEST_USERNAME;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const DESKTOP_DIR = `/home/${userName}/Desktop`;
const EN_MSG = "This file will be hidden if the file name starts with '.'. Do you want to hide it?";
const CN_MSG = '文件名以“.”开始将会隐藏此文件，请确认是否继续？';

describe('1810283-不勾选显示隐藏文件-桌面以点开头新建/重命名-弹窗提示-英文文案', () => {
    let isEnglish = false;

    async function assertHiddenDialog(agent, device, sceneName) {
        const msg = isEnglish ? EN_MSG : CN_MSG;
        // 文案与按钮合并为一次视觉断言（原实现的 aiWaitFor + 按钮 aiAssert 是两次模型调用，且 aiWaitFor 超时 20s 属固定成本）
        const dialogPrompt = `弹出隐藏文件提示弹窗，弹窗文案为：${msg}，且弹窗中的按钮为${isEnglish ? '【Hide】和【Cancel】两个英文按钮' : '【隐藏】和【取消】两个按钮'}`;
        // Enter 提交后弹窗存在渲染延迟：固定等待 1.5s 后单次断言，失败补按 Enter 再断言一次 --UT005045(许琪)
        await sleep(1500);
        try {
            await agent.aiAssert(dialogPrompt, { timeoutMs: 10000 });
        } catch (error) {
            console.log(`首次断言隐藏文件提示弹窗失败，补按 Enter 后重试: ${String(error?.message || error).split('\n')[0]}`);
            await device.pressKey('Enter');
            await sleep(1500);
            await agent.aiAssert(dialogPrompt, { timeoutMs: 10000 });
        }
        console.log(`场景【${sceneName}】弹出隐藏文件提示弹窗，文案与按钮符合预期`);
    }

    async function cancelHiddenDialog(agent, device) {
        const cancelLabel = isEnglish ? '弹窗中的Cancel按钮' : '弹窗中的取消按钮';
        // doubao-vision 定位偶发返回畸形 bbox（实录：["<point>503 544<","/point>, <point>595 561</","point>"]），
        // midscene 会直接抛 ServiceError 且不自动重试，导致整个用例中断。这里点取消失败时按 Esc 兜底并校验弹窗已关闭。
        let closed = false;
        for (let attempt = 1; attempt <= 3 && !closed; attempt++) {
            try {
                await agent.aiTap(cancelLabel);
            } catch (error) {
                console.log(`第${attempt}次点击取消按钮失败，改用 Esc 关闭弹窗: ${String(error?.message || error).split('\n')[0]}`);
                await device.pressKey('Escape');
            }
            await sleep(1200);
            closed = !(await agent.aiBoolean('界面上仍显示隐藏文件提示弹窗（提示文件名以“.”开头会被隐藏，弹窗底部有两个按钮）'));
            if (!closed) {
                await device.pressKey('Escape');
                await sleep(800);
                closed = !(await agent.aiBoolean('界面上仍显示隐藏文件提示弹窗（提示文件名以“.”开头会被隐藏，弹窗底部有两个按钮）'));
            }
        }
        if (!closed) {
            throw new Error('连续 3 次未能关闭隐藏文件提示弹窗');
        }
        await sleep(800);
    }

    // 前置条件：不勾选【显示隐藏文件】。客观判据：该开关持久化在 ~/.config/deepin/dde-file-manager.json 的
    //   GenericAttribute.ShowedHiddenFiles（beforeEach 的 resetDconfigDefaults 已删除该 json，默认即不显示），
    //   这里显式写 false 并回读校验，替代原「打开文管→主菜单→设置→文件和目录→两次视觉勾选判断」的 6~8 次模型调用 --UT005045(许琪)
    async function ensureNotShowHiddenFiles(system) {
        const cfgPath = `/home/${userName}/.config/deepin/dde-file-manager.json`;
        const writeCmd = `python3 -c 'import json,os;p="${cfgPath}";os.makedirs(os.path.dirname(p),exist_ok=True);d=json.load(open(p)) if os.path.exists(p) else {};d.setdefault("GenericAttribute",{})["ShowedHiddenFiles"]=False;json.dump(d,open(p,"w"),ensure_ascii=False,indent=2)'`
            + `; chown ${userName}:${userName} "${cfgPath}" 2>/dev/null; grep -o '"ShowedHiddenFiles": *[a-zA-Z]*' "${cfgPath}" | head -1`;
        const writeRes = await system.exec(writeCmd, 15000);
        const echo = (writeRes.stdout || '');
        if (!/ShowedHiddenFiles"\s*:\s*false/i.test(echo)) {
            throw new Error(`前置条件准备失败：无法将显示隐藏文件置为不勾选（回读：${echo.trim()}）`);
        }
        // 语言判据（零模型成本）：以桌面窗口标题为准（中文环境为「桌面」、英文环境为「Desktop」），
        // 再退回 /etc/default/locale 的 LANG。注意远端 /bin/sh 是 dash，勿用 for 循环 + $() 组合语法
        const langCmd = 'wmctrl -l | grep -m1 -oE "桌面|Desktop"; echo "|"; grep -m1 "^LANG=" /etc/default/locale 2>/dev/null';
        const langRes = await system.exec(langCmd, 8000);
        const langOut = (langRes.stdout || '');
        isEnglish = /(^|\n)\s*Desktop\s*(\n|$)/.test(langOut) || /en_(US|GB)/i.test(langOut);
        console.log(`前置条件：显示隐藏文件处于未勾选状态；当前系统界面语言为: ${isEnglish ? '英文' : '中文'}`);
    }

    beforeAll(async ({ device, uos, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await uos.showDesktop();
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await clearEnvironment(system);
        await device.pressKey('Esc');
    });

    beforeEach(async ({ device, uos, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
        // 前置条件1：文管设置恢复默认
        const { resetDconfigDefaults } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await resetDconfigDefaults(system);
        await system.exec(`rm -rf "${DESKTOP_DIR}/.1810283"* "${DESKTOP_DIR}/1810283_rename"*`, 10000);
        await system.exec(`touch "${DESKTOP_DIR}/1810283_rename.txt"`, 10000);
        await system.exec(`mkdir -p "${DESKTOP_DIR}/1810283_rename_dir"`, 10000);
        await uos.showDesktop();
        await sleep(1500);
        // 前置条件2：不勾选显示隐藏文件
        await ensureNotShowHiddenFiles(system);
        // 关闭文管进程，避免残留窗口遮挡桌面导致桌面右键菜单点不到
        await system.exec('killall -9 dde-file-manager 2>/dev/null; killall -9 dde-file-dialog 2>/dev/null', 3000);
        await uos.showDesktop();
        await sleep(2000);
        await device.pressKey('Esc');
        await uos.showDesktop();
        await sleep(1500);
    });

    test('1810283-不勾选显示隐藏文件-桌面以点开头新建/重命名-弹窗提示-英文文案', async ({ device, agent, uos, system }) => {
        const newDocMenu = isEnglish ? 'New Document' : '新建文档';
        const textDocItem = isEnglish ? 'Text Document' : '文本文档';
        const newFolderItem = isEnglish ? 'New Folder' : '新建文件夹';
        const renameItem = isEnglish ? 'Rename' : '重命名';

        // 桌面右键带重试：远程环境下 showDesktop 可能残留启动器，右键落空（失败实证：右键后显示应用列表界面）
        // 右键可能命中桌面文件而非空白处，此时菜单是文件菜单（打开/打开方式/压缩），点"新建文件夹"会误触"打开"拉起文本编辑器
        // （失败实证：步骤3 右键后弹出文件菜单，随后 AI 点击拉起文本编辑器、隐藏文件提示弹窗未出现），故必须校验空白处菜单特征项
        const rightClickDesktop = async () => {
            for (let i = 0; i < 4; i++) {
                await device.pressKey('Esc');
                await sleep(800);
                // 清掉上一次误触打开的文本编辑器窗口，避免遮挡桌面
                await system.exec('pkill -f deepin-editor 2>/dev/null; echo DONE', 5000);
                await system.exec('export DISPLAY=:0; DM_USER=$(stat -c %U /run/user/1000 2>/dev/null | tr -cd "a-zA-Z0-9_-"); export XAUTHORITY=/home/${DM_USER:-test}/.Xauthority; wmctrl -k on; echo DESK', 10000);
                await sleep(1000);
                await agent.aiRightClick('桌面空白处');
                await sleep(1000);
                const shown = await agent.aiBoolean(`桌面空白处右键菜单已显示，且菜单中包含${newFolderItem}和${newDocMenu}选项`);
                if (shown) {
                    return;
                }
                console.log(`第${i + 1}次桌面右键未弹出空白处菜单，重试`);
                await device.pressKey('Esc');
                await sleep(800);
            }
            await agent.aiWaitFor(`桌面空白处右键菜单已显示，且菜单中包含${newFolderItem}和${newDocMenu}选项`, { timeoutMs: 15000 });
        };

        console.log('===== 步骤1：在桌面以“.”开头新建文件 =====');
        await rightClickDesktop();
        await agent.aiHover(newDocMenu);
        await agent.aiTap(textDocItem);
        await sleep(1500);
        await device.typeText('.1810283_new_file');
        await device.pressKey('Enter');
        await sleep(1500);

        console.log('===== 步骤2：检查弹窗文案、按钮选项 =====');
        await assertHiddenDialog(agent, device, '桌面以点开头新建文件');
        await cancelHiddenDialog(agent, device);

        console.log('===== 步骤3：在桌面以“.”开头新建文件夹 =====');
        await rightClickDesktop();
        await agent.aiTap(newFolderItem);
        await sleep(1500);
        await device.typeText('.1810283_new_dir');
        await device.pressKey('Enter');
        await sleep(1500);
        await assertHiddenDialog(agent, device, '桌面以点开头新建文件夹');
        await cancelHiddenDialog(agent, device);

        console.log('===== 步骤4：在桌面以“.”开头重命名文件 =====');
        // showDesktop 可能唤出启动器应用列表（失败实证：截图显示归档管理器等应用图标），先 Esc 再用 wmctrl 显示真实桌面
        const showRealDesktop = async () => {
            await device.pressKey('Esc');
            await sleep(800);
            await system.exec('export DISPLAY=:0; DM_USER=$(stat -c %U /run/user/1000 2>/dev/null | tr -cd "a-zA-Z0-9_-"); export XAUTHORITY=/home/${DM_USER:-test}/.Xauthority; wmctrl -k on; echo DESK', 10000);
            await sleep(1500);
        };
        await showRealDesktop();
        // 桌面图标可见性：固定等待 + 最多 3 次视觉判定（原 aiWaitFor 20s / 2s 轮询每次都算一次模型调用，超时成本高）
        const ensureDesktopIcon = async (label) => {
            const desc = `桌面上显示名为 ${label} 的图标（图标标题可能换行或渲染出空格，只要名称包含 ${label} 即可）`;
            let visible = false;
            for (let i = 0; i < 3 && !visible; i++) {
                if (i > 0) {
                    await uos.showDesktop();
                    await sleep(1200);
                    await device.pressKey('Esc');
                    await sleep(600);
                }
                try {
                    visible = await agent.aiBoolean(desc);
                } catch (error) {
                    visible = false;
                }
            }
            if (!visible) {
                throw new Error(`断言失败：桌面上未显示 ${label} 的图标`);
            }
        };
        await ensureDesktopIcon('1810283_rename.txt');
        await agent.aiRightClick('桌面上的1810283_rename.txt文件');
        // 右键菜单渲染极快，固定等待替代 aiWaitFor 15s；菜单未弹出时后续 aiTap(重命名) 会直接报错
        await sleep(1200);
        await agent.aiTap(renameItem);
        await sleep(1500);
        await device.pressKey('ctrl+a');
        await device.typeText('.1810283_rename');
        await device.pressKey('Enter');
        await sleep(1500);
        await assertHiddenDialog(agent, device, '桌面以点开头重命名文件');
        await cancelHiddenDialog(agent, device);

        console.log('===== 步骤5：在桌面以“.”开头重命名文件夹 =====');
        // 同样不能用 showDesktop（会唤出启动器），复用真实桌面切换
        await showRealDesktop();
        await ensureDesktopIcon('1810283_rename_dir');
        await agent.aiRightClick('桌面上的1810283_rename_dir文件夹');
        await sleep(1200);
        await agent.aiTap(renameItem);
        await sleep(1500);
        await device.pressKey('ctrl+a');
        await device.typeText('.1810283_rename_dir');
        await device.pressKey('Enter');
        await sleep(1500);
        await assertHiddenDialog(agent, device, '桌面以点开头重命名文件夹');
        await cancelHiddenDialog(agent, device);

        // 桌面进程健康检查带重试（失败实证：远程连接瞬断恢复后单次 pidof 返回 0 误报，实际桌面操作均正常）
        // 失败实证：本机桌面由 dde-shell 提供，不存在 dde-desktop 进程，只查 dde-desktop 永远为 0，须兼容两者
        let pidCount = 0;
        for (let i = 0; i < 3 && pidCount < 1; i++) {
            const pidRes = await system.exec('pidof dde-desktop dde-shell | wc -w', 10000);
            pidCount = parseInt((pidRes.stdout || '0').trim(), 10);
            if (pidCount < 1) {
                console.log(`第${i + 1}次检查 dde-desktop 进程数为 0，2s 后重试`);
                await sleep(2000);
            }
        }
        if (pidCount < 1) {
            throw new Error('断言失败：操作过程中桌面进程已退出');
        }
        console.log('✅ 新建/重命名以“.”开头的文件与文件夹均弹出隐藏文件提示弹窗，文案与按钮符合预期');
    }, { timeout: 900000, tags: ['1810283', 'level3', 'remote', 'top_area', 'menu', 'english', 'xuqi'] });

    afterEach(async ({ device, uos, system }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await system.exec(`rm -rf "${DESKTOP_DIR}/.1810283"* "${DESKTOP_DIR}/1810283_rename"*`, 10000);
        await device.pressKey('Esc');
        await uos.showDesktop();
    });

    afterAll(async ({ device, uos, system }) => {
        console.log('5. afterAll: 清理测试套件');
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await system.exec(`rm -rf "${DESKTOP_DIR}/.1810283"* "${DESKTOP_DIR}/1810283_rename"*`, 10000);
        await system.exec(`find "${DESKTOP_DIR}" -maxdepth 1 -name '新建文本*' -delete 2>/dev/null || true`, 10000);
        await closeFileManager(system);
        await clearEnvironment(system);
        await device.pressKey('Esc');
        await uos.showDesktop();
    });
});
