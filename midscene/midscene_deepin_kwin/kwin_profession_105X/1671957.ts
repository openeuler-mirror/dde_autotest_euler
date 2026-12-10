/**
 * 用例 PMSID: 1671957
 * 用例标题: 打开输入法窗口后进入/退出多任务视图
 * 生成时间: 2026-11-05
 * 用例编写人: UT004871（李丽岐）
 */

describe('1671957-打开输入法窗口后进入/退出多任务视图', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
        const { cleanDesktopEnvironment } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
        await cleanDesktopEnvironment(device, uos, agent);
        await uos.showDesktop();

        // 前置条件1：打开控制中心、浏览器、终端窗口
        console.log('前置条件1：打开控制中心、浏览器、终端窗口');
        await uos.openApp('控制中心');
        await sleep(1000);
        await uos.openApp('浏览器');
        await sleep(1000);
        await uos.openApp('终端');
        await sleep(1000);

        // 前置条件2：切换到搜狗中文输入法，检查右下角是否出现搜狗输入法界面
        console.log('前置条件2：切换到搜狗中文输入法');
        let switched = false;
        for (let i = 0; i < 10; i++) {
            await device.pressKey('Ctrl', 'Shift');
            await sleep(2000);
            try {
                await agent.aiAssert('屏幕右下角显示了搜狗输入法界面', { timeout: 3000 });
                console.log(`前置条件2：第${i + 1}次切换，右下角出现搜狗输入法界面`);
                switched = true;
                break;
            } catch (e) {
                console.log(`前置条件2：第${i + 1}次切换，暂未出现搜狗输入法界面`);
            }
        }
        assertTrue(switched, '前置条件2：切换10次均未出现搜狗输入法界面');
    });

    beforeEach(async ({ device, agent }) => {
        console.log('2. beforeEach: 每个测试前的准备');
    });

    test('1671957-打开输入法窗口后进入/退出多任务视图', async ({ device, agent, uos, system }) => {
        const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

        // 通过 KWin DBus 检测多任务视图特效是否激活
        const isMultitaskViewActive = async () => {
            const res = await system.exec('qdbus org.kde.KWin /Effects org.kde.kwin.Effects.activeEffects 2>/dev/null');
            return (res.stdout || '').includes('multitaskview');
        };

        // 步骤1：进入多任务视图后再退出，查看输入法窗口位置
        console.log('步骤1：进入多任务视图后再退出，查看输入法窗口位置');

        // beforeEach中fcitx被切回英文，这里重新切换到搜狗中文输入法
        console.log('步骤1：重新切换到搜狗中文输入法');
        let reSwitched = false;
        for (let i = 0; i < 10; i++) {
            await device.pressKey('Ctrl', 'Shift');
            await sleep(2000);
            try {
                await agent.aiAssert('屏幕右下角显示了搜狗输入法界面', { timeout: 3000 });
                console.log(`步骤1：第${i + 1}次切换，右下角出现搜狗输入法界面`);
                reSwitched = true;
                break;
            } catch (e) {
                console.log(`步骤1：第${i + 1}次切换，暂未出现搜狗输入法界面`);
            }
        }
        assertTrue(reSwitched, '步骤1：重新切换搜狗输入法失败');

        // 进入多任务视图
        await device.pressKey('Super', 'S');
        await sleep(2000);
        let entered = false;
        for (let t = 0; t < 10; t++) {
            if (await isMultitaskViewActive()) {
                entered = true;
                break;
            }
            await sleep(500);
        }
        assertTrue(entered, '步骤1：未成功进入多任务视图');

        // 退出多任务视图
        await device.pressKey('Super', 'S');
        await sleep(2000);
        let exited = false;
        for (let t = 0; t < 10; t++) {
            if (!(await isMultitaskViewActive())) {
                exited = true;
                break;
            }
            await sleep(500);
        }
        assertTrue(exited, '步骤1：未成功退出多任务设图');

        // 预期：输入法窗口位置不会自动移动
        await agent.aiAssert('屏幕上输入法窗口位置正常，未发生自动移动', '步骤1：输入法窗口位置发生自动移动');
        await agent.logScreenshot('步骤1-输入法窗口位置');
        console.log('步骤1通过');

    }, { timeout: 1800000, tags: ['1671957', 'level4', 'kwin_profession_105X'] });

    afterEach(async ({ device, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
    });

    afterAll(async ({ uos, agent, device, system }) => {
        const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
        console.log('5. afterAll: 清理测试套件');
        // 切换回英文输入法
        await device.pressKey('Ctrl', 'Shift');
        await sleep(500);
        await system.exec('killall -9 dde-control-center 2>/dev/null || true');
        await system.exec('killall -9 browser 2>/dev/null || true');
        await system.exec('killall -9 deepin-terminal 2>/dev/null || true');
        await uos.showDesktop();
    });
});
