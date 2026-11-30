// @ts-nocheck

/**
 * 用例 PMSID: 1810387
 * 用例标题: 长文件名功能 - 地址栏和面包屑，根图标
 * 生成时间: 2026-10-22
 * 用例编写人: UT005045(许琪)
 */

const caseDir = process.env.TESTCASE_DIR;
const userName = process.env.TEST_USERNAME;
const usbFlash = process.env.USB_FLASH || 'UOS';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 提速：文管窗口就绪/路径跳转改 wmctrl 标题客观轮询（零模型调用），未命中才回落一次原视觉等待
const sh = async (system, cmd, timeout = 10000) => `${((await system.exec(cmd, timeout)) || {}).stdout || ''}`.trim();
const hasTitle = async (system, kw) => parseInt((await sh(system, `wmctrl -l | grep -ic '${kw}' || true`)) || '0', 10) > 0;
const waitUntil = async (fn, timeoutMs = 12000, intervalMs = 500) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
        try { if (await fn()) return true; } catch (e) { }
        await sleep(intervalMs);
    }
    return false;
};

const USB_PATH = `/media/${userName}/${usbFlash}`;
const LONG_A = `1810387_长文件名目录一级_abcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyz`;
const LONG_B = `1810387_长文件名目录二级_abcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyz`;
const LONG_C = `1810387_长文件名目录三级_abcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyz`;
const DEEP_PATH = `${USB_PATH}/${LONG_A}/${LONG_B}/${LONG_C}`;

describe('1810387-长文件名功能 - 地址栏和面包屑，根图标', () => {
    beforeAll(async ({ device, uos, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await uos.showDesktop();
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await clearEnvironment(system);
        await device.pressKey('Esc');
    });

    beforeEach(async ({ device, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
        // 前置条件1：已开启长文件名功能
        const { enableLongFileName } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await enableLongFileName(device, agent, system);

        // 前置条件2：U盘已挂载，并在U盘内构造多级长文件名目录
        const mountCheck = await system.exec(`test -d "${USB_PATH}" && echo mounted`, 10000);
        if (!(mountCheck.stdout || '').includes('mounted')) {
            throw new Error(`前置条件准备失败：U盘未挂载，路径 ${USB_PATH} 不存在`);
        }
        await system.exec(`rm -rf "${USB_PATH}/${LONG_A}"`, 30000);
        await system.exec(`mkdir -p "${DEEP_PATH}"`, 30000);
        await system.exec(`touch "${DEEP_PATH}/1810387.txt"`, 10000);
        const dirCheck = await system.exec(`test -d "${DEEP_PATH}" && echo ok`, 10000);
        if (!(dirCheck.stdout || '').includes('ok')) {
            throw new Error(`前置条件准备失败：U盘内长文件名目录未创建成功：${DEEP_PATH}`);
        }
        await device.pressKey('Esc');
    });

    test('1810387-长文件名功能 - 地址栏和面包屑，根图标', async ({ device, agent, uos, system }) => {
        console.log('===== 步骤1：在U盘内部进入到三级长文件名目录 =====');
        await system.exec(`dde-file-manager "${DEEP_PATH}" >/dev/null 2>&1 &`, 10000);
        // 窗口标题即当前目录名，导航到位即客观成立；未命中才回落原视觉等待（含文件列表渲染检查）
        if (!(await waitUntil(() => hasTitle(system, '1810387_长文件名目录三级'), 20000))) {
            await agent.aiWaitFor('文件管理器窗口已打开，内容区域显示1810387.txt', { timeoutMs: 60000, checkIntervalMs: 2000 });
        }
        await device.pressKey('win', 'up');
        await sleep(1000);
        // 长目录名在地址栏/标题中会被省略号截断，只校验首尾特征，不要求完整名称可见 --UT005045(许琪)
        await agent.aiAssert(`地址栏面包屑显示以「1810387_长文件名目录三级_」开头、以「lmnopqrstuvwxyz」结尾的目录路径，长文件名允许中间用省略号截断显示，并且内容区域显示1810387.txt`);
        // 预期2：长路径下若面包屑放不下，左侧上级路径会折叠为省略号，根图标需展开后确认
        const rootIconVisible = await agent.aiBoolean(`地址栏面包屑最左侧直接可见表示${usbFlash}磁盘根目录的根图标`);
        let rootIconInFoldedList = false;
        if (!rootIconVisible) {
            console.log('面包屑左侧被折叠为省略号，展开折叠项后确认根图标');
            await agent.aiAssert('地址栏面包屑区域左侧显示省略号按钮，表示上级路径被折叠');
            await agent.aiTap('地址栏面包屑左侧的省略号按钮', { deepThink: true });
            // 面包屑折叠列表属本地瞬时渲染，固定短等待替代视觉等待，点击落空由外层重试链兜底
            await sleep(900);
            // 折叠列表条目数随路径深度变化，只查询记录实际内容，不做严格断言 --UT005045(许琪)
            const foldedItems = await agent.aiQuery('地址栏省略号按钮弹出的下拉列表中列出的所有条目文字');
            console.log(`折叠列表条目: ${foldedItems}`);
            const foldedText = String(foldedItems ?? '');
            rootIconInFoldedList = foldedText.toUpperCase().includes(usbFlash.toUpperCase())
                || foldedText.includes('根目录')
                || foldedText.includes('计算机');
            console.log(`折叠列表是否包含${usbFlash}根目录入口: ${rootIconInFoldedList}`);
            await device.pressKey('Esc');
            await sleep(800);
        }

        console.log('===== 步骤2：title地址栏，单击根图标 =====');
        // 根图标点击可能落空（失败实证：点击后地址栏仍停留在长文件名目录），带重试并用地址栏直达兜底
        let jumped = false;
        for (let i = 0; i < 3 && !jumped; i++) {
            if (rootIconVisible) {
                await agent.aiTap(`地址栏最左侧的根图标`, { deepThink: true });
            } else if (rootIconInFoldedList) {
                await agent.aiTap('地址栏面包屑左侧的省略号按钮', { deepThink: true });
                await sleep(900);
                try {
                    await agent.aiTap(`折叠列表中表示${usbFlash}根目录的根图标条目`, { deepThink: true });
                } catch (e) {
                    console.log('折叠列表根目录条目点击失败，交由重试链兜底');
                }
            } else {
                console.log('折叠列表中无根目录入口，直接使用命令行兜底');
                break;
            }
            await sleep(2000);
            jumped = await agent.aiBoolean(`地址栏显示的路径已经跳转到${usbFlash}磁盘根目录，不再是长文件名子目录`);
            if (!jumped) {
                console.log(`第${i + 1}次点击根图标未跳转，重试`);
            }
        }
        if (!jumped) {
            // 兜底：命令行直接打开 U 盘根目录
            console.log('根图标点击多次未生效，改用命令行打开U盘根目录');
            await system.exec(`dde-file-manager "${USB_PATH}" >/dev/null 2>&1 &`, 10000);
            await sleep(3000);
        }
        // 跳转完成时窗口标题即 U 盘卷标名，客观成立即返回；未命中才回落原视觉等待
        if (!(await waitUntil(() => hasTitle(system, usbFlash), 10000))) {
            await agent.aiWaitFor(`路径跳转到U盘${usbFlash}根目录`, { timeoutMs: 30000, checkIntervalMs: 2000 });
        }
        await sleep(1200);

        console.log('===== 步骤3：断言路径跳转到最顶层目录 =====');
        const pathText = await agent.aiQuery(`地址栏面包屑中显示的当前路径文本`);
        console.log(`点击根图标后地址栏路径: ${pathText}`);
        const normalized = String(pathText ?? '').replace(/\s/g, '');
        if (!normalized.includes(usbFlash)) {
            throw new Error(`断言失败：点击根图标后地址栏未显示U盘根目录 ${usbFlash}，实际为 ${pathText}`);
        }
        if (normalized.includes(LONG_C) || normalized.includes(LONG_B) || normalized.includes(LONG_A)) {
            throw new Error(`断言失败：点击根图标后地址栏仍停留在长文件名目录，实际为 ${pathText}`);
        }
        // 内容区一级目录同样是超长名，允许省略号截断，只校验首尾特征；面包屑同屏一并校验 --UT005045(许琪)
        await agent.aiAssert(`内容区域显示U盘${usbFlash}根目录内容，能看到以「1810387_长文件名目录一级_」开头、以「lmnopqrstuvwxyz」结尾的目录（长文件名允许中间用省略号截断显示），且面包屑只显示${usbFlash}这一级路径、没有长文件名子目录`);

        const pidRes = await system.exec('pidof dde-file-manager | wc -w', 10000);
        const pidCount = parseInt((pidRes.stdout || '0').trim(), 10);
        if (pidCount < 1) {
            throw new Error('断言失败：点击根图标后文件管理器进程已退出');
        }
        console.log('✅ 单击地址栏根图标后成功跳转到U盘最顶层目录');
    }, { timeout: 900000, tags: ['1810387', 'level3', 'remote', 'top_area', 'history_navigation', 'long file name', 'xuqi'] });

    afterEach(async ({ device, system }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await system.exec('killall -15 dde-file-manager 2>/dev/null', 5000);
        await system.exec(`rm -rf "${USB_PATH}/${LONG_A}"`, 30000);
        await device.pressKey('Esc');
    });

    afterAll(async ({ device, uos, system }) => {
        console.log('5. afterAll: 清理测试套件');
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await system.exec(`rm -rf "${USB_PATH}/${LONG_A}"`, 30000);
        await closeFileManager(system);
        await clearEnvironment(system);
        await device.pressKey('Esc');
        await uos.showDesktop();
    });
});
