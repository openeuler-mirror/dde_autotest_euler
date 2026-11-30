/**
 * 用例 PMSID: 1806353
 * 用例标题: Bug192717转：框选最近使用的多个文件，拖拽到其他目录，中间点取消
 * 生成时间: 2026-10-28 15:00:00
 * 用例编写人: UT005160(蓝雁玲)
 *
 * 说明：真实打开多个文档让「最近访问」产生多条记录，框选其中多个条目后拖向另一个目录，
 * 拖拽途中发送 Escape 模拟“点取消”，验证取消生效（目标目录没有新文件、源文件仍在、文管正常）。
 *
 * 关于“途中取消”的实现：aiDrag 是一次性完成按下-移动-抬起的原子动作，无法在中途插事件，
 * 因此这里在发起拖拽前用后台定时任务在约 1.2 秒后发送 Escape，让取消动作真正落在拖拽过程中。
 * 若 Escape 落点错过拖拽窗口导致文件被搬走，脚本会明确记录并判定为“取消未生效”，不会硬说通过。
 */
const caseDir = process.env.TESTCASE_DIR;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const USER = process.env.TEST_USERNAME || 'uos';
const SRC_DIR = `/home/${USER}/Desktop/recent_1806353`;
const DST_DIR = `/home/${USER}/Desktop/recent_dst_1806353`;
const DST_NAME = 'recent_dst_1806353';
const FILES = ['r1_1806353.txt', 'r2_1806353.txt', 'r3_1806353.txt', 'r4_1806353.txt'];
describe('1806353-Bug192717转：框选最近使用的多个文件，拖拽到其他目录，中间点取消', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await uos.showDesktop();
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await clearEnvironment(system);
        await system.exec(`rm -rf "${SRC_DIR}" "${DST_DIR}"; mkdir -p "${SRC_DIR}" "${DST_DIR}"`, 10000);
        await system.exec(`echo "1806353" > "${SRC_DIR}/r1_1806353.txt"`, 10000);
        await system.exec(`echo "1806353" > "${SRC_DIR}/r2_1806353.txt"`, 10000);
        await system.exec(`echo "1806353" > "${SRC_DIR}/r3_1806353.txt"`, 10000);
        await system.exec(`echo "1806353" > "${SRC_DIR}/r4_1806353.txt"`, 10000);

    });
    beforeEach(async ({ uos }) => {
        console.log('2. beforeEach: 每个测试前的准备');
        await uos.showDesktop();
    });
    test('1806353-Bug192717转：框选最近使用的多个文件，拖拽到其他目录，中间点取消', async ({ device, agent, uos, system }) => {
        const { countFileManagerWindows } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        console.log('===== 前置：逐个打开素材文件，让最近访问产生多条记录 =====');
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiWaitFor('文件管理器界面已显示', { timeoutMs: 30000 });
        await device.pressKey('Ctrl+L');
        await agent.aiWaitFor('地址栏已进入可编辑状态', { timeoutMs: 10000 });
        await device.pressKey('Ctrl+A');
        await device.pressKey('Delete');
        await agent.aiInput(SRC_DIR, '顶部的地址栏输入框');
        await device.pressKey('Enter');
        await sleep(4000);
        await agent.aiWaitFor('工作区显示 recent_1806353 目录内容', { timeoutMs: 30000 });
        for (const f of FILES) {
            await agent.aiDoubleClick(`工作区中的文件"${f}"`);
            await sleep(5000);
            await agent.aiWaitFor('默认程序已打开该文本文件', { timeoutMs: 30000 });
            await device.pressKey('Alt+F4');
            await sleep(2500);
            if (await agent.aiBoolean('页面出现保存修改的确认弹窗')) {
                await agent.aiTap('弹窗中的"不保存"按钮');
                await sleep(1500);
            }
            console.log(`已打开并关闭: ${f}`);
        }
        console.log('===== 步骤1：打开文管「最近访问」，框选多个文件拖拽到其他目录，途中点取消 =====');
        await uos.showDesktop();
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiWaitFor('文件管理器界面已显示', { timeoutMs: 30000 });
        await agent.aiTap('文件管理器左侧边栏的"最近访问"');
        await agent.aiWaitFor('工作区已进入最近访问目录', { timeoutMs: 25000 });
        await device.pressKey('F5');
        await sleep(3000);
        const hasMulti = await agent.aiBoolean('最近访问列表中包含多个以 r1_1806353、r2_1806353 等命名的文件条目');
        console.log(`最近访问中是否有多条测试记录: ${hasMulti}`);
        if (!hasMulti) {
            throw new Error('前置失败：最近访问中未产生足够的测试文件记录');
        }
        // 框选：从列表空白处拖出一个选择框覆盖多个条目
        await agent.aiDrag('最近访问列表区域的空白处（图标视图下方）', '最近访问列表中的第三个文件条目', { deepThink: true });
        await sleep(2000);
        const selectedCount = await agent.aiBoolean('最近访问列表中有多个文件条目同时处于选中高亮状态');
        console.log(`框选后是否多选成功: ${selectedCount}`);
        if (!selectedCount) {
            console.log('⚠️ 框选未形成多选，改用 Ctrl+A 全选继续验证取消语义');
            await device.pressKey('Ctrl+a');
            await sleep(1500);
        }
        // 先把目标目录加入快捷访问，保证拖拽有一个稳定的落点
        await agent.aiTap('文件管理器左侧边栏的"桌面"');
        await agent.aiWaitFor('工作区已进入桌面目录', { timeoutMs: 20000 });
        await device.pressKey('F5');
        await sleep(2500);
        await agent.aiRightClick(`工作区中的文件夹"${DST_NAME}"`);
        await agent.aiWaitFor('右键菜单已弹出', { timeoutMs: 15000 });
        await agent.aiTap('右键菜单中的"添加到快捷访问"');
        await sleep(3500);
        const winBefore = await countFileManagerWindows(system, 20000);
        await agent.aiTap('文件管理器左侧边栏的"最近访问"');
        await agent.aiWaitFor('工作区已进入最近访问目录', { timeoutMs: 25000 });
        await sleep(2000);
        // 关键：后台定时 1.2 秒后发送 Escape，让“取消”真实落在拖拽过程中
        console.log('发起拖拽，并在约 1.2 秒后发送 Escape 模拟途中取消');
        await system.exec('( sleep 1.2; xdotool key --clearmodifiers Escape ) >/dev/null 2>&1 &', 1500);
        await agent.aiDrag('最近访问列表中处于选中状态的多个文件条目', `文件管理器左侧边栏快捷访问区域中的"${DST_NAME}"`, { deepThink: true });
        await sleep(5000);
        // 预期1：取消成功，文管正常
        const movedCount = await system.exec(`ls -1 "${DST_DIR}" 2>/dev/null | wc -l`, 15000);
        const moved = parseInt(((movedCount && movedCount.stdout) || '0').trim(), 10);
        const srcCount = await system.exec(`ls -1 "${SRC_DIR}" 2>/dev/null | wc -l`, 15000);
        const srcLeft = parseInt(((srcCount && srcCount.stdout) || '0').trim(), 10);
        console.log(`目标目录文件数: ${moved} | 源目录文件数: ${srcLeft}`);
        await agent.aiAssert('拖拽被取消后文件管理器界面正常显示，未出现崩溃、白屏或错误弹窗');
        if (moved > 0) {
            console.log(`⚠️ 目标目录中出现了 ${moved} 个文件，说明 Escape 未落在拖拽过程中（取消未生效），本次不能再声称“取消成功”`);
            throw new Error('1806353 拖拽途中取消未生效：文件已被移动到目标目录，需人工复核取消时机或改用鼠标事件注入');
        }
        const intact = srcLeft === FILES.length;
        console.log(`源目录文件完整保留: ${intact}`);
        if (!intact) {
            throw new Error(`取消后源目录文件数异常，期望 ${FILES.length}，实际 ${srcLeft}`);
        }
        const winAfter = await countFileManagerWindows(system, 20000);
        console.log(`取消前后窗口数: ${winBefore} -> ${winAfter}`);
        await agent.aiAssert('取消拖拽后最近访问列表仍正常显示原有文件条目，文件管理器窗口数量未发生异常变化');
        console.log('预期1：取消成功，文管正常');
        console.log('===== 测试全部通过 =====');
    }, { timeout: 1800000, tags: ['1806353', 'level2', 'smoke','file_operations', 'DITT', 'lanyanling'] });
    afterEach(async ({ device, system }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await system.exec('killall -9 dde-file-manager 2>/dev/null; true', 3000);
        await system.exec('killall deepin-editor 2>/dev/null; true', 3000);
        await device.pressKey('Alt+F4');
        await sleep(2000);
    });
    afterAll(async ({ uos, agent, system }) => {
        console.log('5. afterAll: 清理测试套件');
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await system.exec(`rm -rf "${SRC_DIR}" "${DST_DIR}" 2>/dev/null; true`, 20000);
        await closeFileManager(system);
        await clearEnvironment(system);
        await uos.showDesktop();
    });
});
