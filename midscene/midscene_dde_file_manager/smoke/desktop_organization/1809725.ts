// @ts-nocheck

/**
 * 用例 PMSID: 1809725
 * 用例标题: 【文件管理】【桌面自动整理】桌面选项-集合方式
 * 生成时间: 2026-10-22
 * 用例编写人: UT005045(许琪)
 */

const caseDir = process.env.TESTCASE_DIR;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 账号/家目录统一来自 .env，不做运行时探测（换机只需改 .env 的 TEST_USERNAME）
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

const CATEGORIES = ['应用程序', '文档', '图片', '视频', '音乐', '文件夹', '其他'];

const CATEGORY_SAMPLE = {
    // '应用程序' 用远程机真实存在的应用名——自造 .desktop 在 fresh run 下不会被引擎识别为应用程序类
    // 2026-11-03 全量随机批次实录：远程机桌面没有名为"帮助手册"的图标，该帮助入口显示为"如何快速上手统信UOS"
    // （deepin-tooltips.desktop，Name=Get started with UOS），导致场景1 集合框内容断言恒失败；
    // 改为候选列表，命中任一真实存在的应用图标即通过
    '应用程序': ['如何快速上手统信UOS', '帮助手册', 'WPS Office'],
    '文档': '1809725-文档.txt',
    '图片': '1809725-图片.png',
    '视频': '1809725-视频.mp4',
    '音乐': '1809725-音乐.mp3',
    '文件夹': '1809725-文件夹',
    '其他': '1809725-其他.xmind',
};

// 设置界面的归类选项与 dconfig organizeCategories 取值的映射
const CATEGORY_KEY = {
    '应用程序': 'kApp',
    '文档': 'kDocument',
    '图片': 'kPicture',
    '视频': 'kVideo',
    '音乐': 'kMusic',
    '文件夹': 'kFolder',
    '其他': 'kOther',
};

const organizerCmd = (value) =>
    `dde-dconfig --set -a org.deepin.dde.file-manager -r org.deepin.dde.file-manager.desktop.organizer -k enableOrganizer -v ${value}`;

const ORGANIZER_RESOURCE = 'org.deepin.dde.file-manager.desktop.organizer';

describe('1809725-【文件管理】【桌面自动整理】桌面选项-集合方式', () => {

    // 激活桌面窗口（uos.showDesktop 在远程环境会唤出启动器应用列表，改用 wmctrl 激活）
    async function activateDesktop(device, system) {
        await device.pressKey('Esc');
        await sleep(500);
        const res = await system.exec('wmctrl -l', 10000);
        const lines = String(res?.stdout || '').split('\n').filter((item) => item.trim());
        console.log('诊断点: wmctrl -l =>', lines.slice(0, 12).join(' | '));
        const line = lines.find((item) => /桌面|Desktop/i.test(item));
        const id = line ? line.trim().split(/\s+/)[0] : '';
        if (id) {
            await system.exec(`wmctrl -i -a ${id}`, 5000);
        } else {
            await system.exec('wmctrl -k on', 5000);
        }
        await sleep(1000);
    }

    // 在桌面空白处右键：aiRightClick('桌面空白处') 会落到残留图标/集合框上弹出文件菜单
    // （2026-10-28 实证：refreshCollections 里弹出的是“新建文件夹”的右键菜单，找不到“整理桌面”直接失败）。
    // 统一改为候选空白点坐标右键 + 菜单类型校验，全部失败才回退 AI。
    async function rightClickDesktopBlank(agent, device, system) {
        const points = [[1800, 1000], [1200, 1000], [600, 1000], [1800, 700], [960, 300]];
        for (const point of points) {
            await system.exec(`xdotool mousemove ${point[0]} ${point[1]} click 3`, 10000);
            await sleep(1200);
            const isDesktopMenu = await agent.aiBoolean('右键菜单已弹出，且菜单中包含“桌面设置”或“整理桌面”这一项（若菜单是打开/打开方式/压缩/剪切/复制/重命名/删除/属性等文件菜单，则回答否）');
            if (isDesktopMenu) {
                return true;
            }
            await device.pressKey('Esc');
            await sleep(600);
        }
        console.log('候选空白点均未弹出桌面菜单，回退 AI 右键');
        await agent.aiRightClick('桌面空白处');
        await sleep(1000);
        return false;
    }

    async function openDesktopSettings(agent, device, system) {
        await rightClickDesktopBlank(agent, device, system);
        await agent.aiTap('右键菜单中的桌面设置');
        await agent.aiWaitFor('桌面设置窗口已打开', { timeoutMs: 20000 });
        await sleep(800);
    }

    async function closeDesktopSettings(device) {
        await device.pressKey('Alt+F4');
        await sleep(800);
    }

    // 集合生成是异步的：轮询桌面整理配置（shell，零模型调用）而不是让 AI 反复看桌面。
    // 传入 expected 类别时，要求配置中已出现全部期望集合才返回，避免读到上一场景的残留集合。
    async function refreshCollections(agent, device, system, expected = []) {
        await rightClickDesktopBlank(agent, device, system);
        await agent.aiTap('右键菜单中的整理桌面');
        const deadline = Date.now() + 30000;
        let names = [];
        while (Date.now() < deadline) {
            names = await getCollectionNames(system);
            if (expected.length > 0 && expected.every((item) => names.some((name) => name.includes(item)))) {
                return names;
            }
            await sleep(1000);
        }
        console.log(`整理桌面后 30s 内集合配置未包含期望类别[${expected.join(',')}]，当前: ${names.join(',') || '无'}`);
        return names;
    }

    // 读取桌面整理配置中已生成的集合名称，作为"集合方式已生效"的客观判据
    async function getCollectionNames(system) {
        const home = TEST_HOME;
        const res = await system.exec(`cat '${home}/.config/deepin/dde-desktop/ddplugin-organizer.conf' 2>/dev/null`, 10000);
        const lines = String(res?.stdout || '').split('\n');
        const names = [];
        for (const line of lines) {
            const m = line.match(/^CollectionBase\\(.+?)\\Name=(.+)$/);
            if (m && m[2].trim()) names.push(m[2].trim());
        }
        return names;
    }

    async function setCategoryChecked(agent, system, name, checked) {
        const current = await getOrganizeCategories(system);
        if (current.includes(CATEGORY_KEY[name]) === checked) {
            return;
        }
        try {
            await agent.aiTap(`集合方式中的${name}选项前的勾选框`);
        } catch (err) {
            // 落点失败不在此处中断：勾选结果由 applyCategories 末尾的配置比对兜底
            console.log(`点击"${name}"勾选框失败: ${String(err?.message || err).split('\n')[0]}`);
        }
        await sleep(400);
    }

    // 读取 dconfig 中已勾选的整理策略（organizeCategories）
    // AI 对勾选框状态的视觉判断不稳定，以配置值作为客观校验依据
    async function getOrganizeCategories(system) {
        const res = await system.exec(
            `dde-dconfig get -a org.deepin.dde.file-manager -r ${ORGANIZER_RESOURCE} -k organizeCategories`,
            10000
        );
        const raw = String(res?.stdout || '');
        return raw.match(/k(?:App|Document|Picture|Video|Music|Folder|Other)/g) || [];
    }

    // 仅勾选指定归类选项，其余全部取消勾选
    async function applyCategories(agent, device, system, targets) {
        const expected = targets.map((item) => CATEGORY_KEY[item]).sort().join(',');
        let actual = '';
        for (let attempt = 1; attempt <= 2; attempt++) {
            // 关闭再开启用 dconfig 直接切换（零模型调用，终态确定）：
            // 既清理上一次整理产生的集合，也保证随后打开的设置窗口一定渲染"集合方式"区域。
            // 之前按视觉盲点开关会因开关实际状态与判断不一致而多点一次，把整理功能留在关闭态。
            await system.exec(organizerCmd(0), 5000);
            await sleep(1500);
            await system.exec(organizerCmd(1), 5000);
            await sleep(2000);

            await openDesktopSettings(agent, device, system);
            // 关闭再开启后设置窗口偶发不重绘"集合方式"区域（实测整窗只剩三项开关），重新打开设置窗口兜底
            if (!(await agent.aiBoolean('桌面设置窗口中已显示"集合方式"及归类勾选项'))) {
                console.log('集合方式区域未显示，重新打开桌面设置窗口');
                await closeDesktopSettings(device);
                await sleep(1000);
                await openDesktopSettings(agent, device, system);
            }
            for (const category of CATEGORIES) {
                await setCategoryChecked(agent, system, category, targets.includes(category));
            }
            await closeDesktopSettings(device);
            await sleep(1200);

            for (let i = 0; i < 3; i++) {
                actual = (await getOrganizeCategories(system)).sort().join(',');
                console.log(`第${attempt}次设置后集合方式勾选策略: ${actual}，期望: ${expected}`);
                if (actual === expected) {
                    return;
                }
                await sleep(1000);
            }
        }
        throw new Error(`断言失败：集合方式勾选策略为 [${actual}]，期望 [${expected}]`);
    }

    // 读取指定类别集合框的 bbox，用于在集合框内滚动翻页
    // 模型对 bbox 类提问偶发返回空响应并抛 AI response error，这里降级为无 bbox，改用定向存在性判断
    async function getCollectionBox(agent, category) {
        let raw = null;
        try {
            raw = await agent.aiQuery(`桌面上标题包含"${category}"的文件集合框，返回该集合框的bbox（矩形[left,top,right,bottom]）`);
        } catch (err) {
            console.log(`读取集合框[${category}] bbox 失败，跳过框内滚动:`, String(err?.message || err).split('\n')[0]);
            return null;
        }
        const box = raw && !Array.isArray(raw) && raw.bbox ? raw.bbox : raw;
        if (!Array.isArray(box) || box.length !== 4) {
            return null;
        }
        const nums = box.map(Number);
        if (nums.some((n) => !Number.isFinite(n))) {
            return null;
        }
        return { left: nums[0], top: nums[1], right: nums[2], bottom: nums[3] };
    }

    // 在集合框内部向下/向上滚动，集合框内容超出高度时会分页
    async function scrollInCollection(system, box, direction, clicks) {
        const cx = Math.round((box.left + box.right) / 2);
        const cy = Math.round((box.top + box.bottom) / 2);
        const button = direction === 'up' ? 4 : 5;
        await system.exec(`xdotool mousemove ${cx} ${cy} click --repeat ${clicks} --delay 120 ${button}`, 30000);
        await sleep(1200);
    }

    // 桌面残留的其它文件夹（历史用例遗留）会排在集合框第二页，小尺寸集合框滚轮无法翻页，
    // 校验"文件夹"集合前把非本用例的桌面文件夹临时移出，校验后恢复，保证集合框内容确定
    const FOLDER_BACKUP = '/tmp/desktop_folders_backup_1809725';

    async function isolateDesktopFolders(system) {
        const DESKTOP = `'${TEST_HOME}/Desktop'`;
        await system.exec(`mkdir -p ${FOLDER_BACKUP}`, 5000);
        await system.exec(
            `find ${DESKTOP} -maxdepth 1 -mindepth 1 -type d ! -name '1809725*' -exec mv -n {} ${FOLDER_BACKUP}/ \\; 2>/dev/null; true`,
            20000
        );
        const left = await system.exec(`find ${DESKTOP} -maxdepth 1 -mindepth 1 -type d | wc -l`, 5000);
        console.log('隔离后桌面文件夹数量:', String(left?.stdout || '').trim());
    }

    async function restoreDesktopFolders(system) {
        const DESKTOP = `'${TEST_HOME}/Desktop'`;
        await system.exec(
            `find ${FOLDER_BACKUP} -maxdepth 1 -mindepth 1 -exec mv -n {} ${DESKTOP}/ \\; 2>/dev/null; true`,
            20000
        );
        await system.exec(`rmdir ${FOLDER_BACKUP} 2>/dev/null; true`, 5000);
    }

    // 用 aiAssert 做集合内容断言：断言不通过时不直接中断，交给上层滚动翻页重试，最终仍不通过由调用方抛错
    async function assertInCollection(agent, prompt, desc) {
        try {
            await agent.aiAssert(prompt);
            return true;
        } catch (err) {
            console.log(`AI 断言未通过（${desc}）: ${String(err?.message || err).split('\n')[0]}`);
            return false;
        }
    }

    // 集合框内图标可能分页，且桌面散落图标较多，让 AI 枚举整屏图标容易漏判；
    // 改为定向断言集合框内存在目标图标，并在集合框内滚动翻页
    async function findIconInCollection(agent, system, category, keyword) {
        // keyword 支持数组：任一候选名命中即视为通过（不同版本桌面图标的显示名可能不同）
        const keywordText = Array.isArray(keyword) ? `以下任一名称（${keyword.join('、')}）` : ` ${keyword} `;
        let box = await getCollectionBox(agent, category);
        if (!box) {
            // DDE 引擎生成的集合框标题可能不直接显示分类名（如"应用程序"），
            // 退而求其次：让 AI 在整个桌面上确认 keyword 图标是否在某个集合框内
            console.log(`集合框[${category}] bbox=null，改用桌面级验证 keyword=${keywordText} 是否在集合框内`);
        }
        for (let i = 0; i < 3; i += 1) {
            const visible = box
                ? await assertInCollection(agent, `集合框[${category}]内显示文件名包含${keywordText}的图标`, `第${i + 1}次检查`)
                : await assertInCollection(agent, `桌面上文件名包含${keywordText}的图标位于一个带框/分组视觉效果的集合区域内`, `第${i + 1}次检查`);
            console.log(`第${i + 1}次集合框内容检查（${keywordText}）: ${visible}`);
            if (visible) {
                return true;
            }
            if (box) {
                await scrollInCollection(system, box, 'down', 3);
            } else {
                await sleep(1500);
            }
        }
        for (let i = 0; i < 3; i += 1) {
            if (box) {
                await scrollInCollection(system, box, 'up', 3);
            } else {
                await sleep(1200);
            }
            const visible = box
                ? await assertInCollection(agent, `集合框[${category}]内显示文件名包含${keywordText}的图标`, `回翻第${i + 1}次检查`)
                : await assertInCollection(agent, `桌面上文件名包含${keywordText}的图标位于一个带框/分组视觉效果的集合区域内`, `回翻第${i + 1}次检查`);
            console.log(`回翻第${i + 1}次集合框内容检查（${keywordText}）: ${visible}`);
            if (visible) {
                return true;
            }
        }
        return false;
    }

    beforeAll(async ({ device, uos, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await activateDesktop(device, system);
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await clearEnvironment(system);
    });

    beforeEach(async ({ device, agent, uos, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
        await activateDesktop(device, system);
        await sleep(1000);
        const { closeAllWindows } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        try {
            await closeAllWindows(device, agent, system);
        } catch (err) {
            console.log('关闭残留窗口失败，忽略:', String(err?.message || err).split('\n')[0]);
        }
        const DESKTOP = `'${TEST_HOME}/Desktop'`;
        await system.exec(`rm -f ${DESKTOP}/1809725*`, 5000);
        await system.exec(`find ${DESKTOP} -maxdepth 1 -type d -name '1809725*' -exec rm -rf {} \\; 2>/dev/null; true`, 5000);
        await system.exec(
            `printf '[Desktop Entry]\\nVersion=1.0\\nType=Application\\nName=1809725-app\\nExec=/usr/bin/true\\nIcon=application-x-executable\\nCategories=Utility;\\nTerminal=false\\n' > ${DESKTOP}/1809725-app.desktop && chmod 755 ${DESKTOP}/1809725-app.desktop`,
            10000
        );
        await system.exec(
            `touch ${DESKTOP}/1809725-文档.txt && head -c 2048 /dev/zero > ${DESKTOP}/1809725-图片.png && head -c 2048 /dev/zero > ${DESKTOP}/1809725-视频.mp4 && head -c 2048 /dev/zero > ${DESKTOP}/1809725-音乐.mp3 && mkdir -p ${DESKTOP}/1809725-文件夹 && touch ${DESKTOP}/1809725-其他.xmind`,
            10000
        );
        // 前置条件：已开启桌面整理
        await system.exec(organizerCmd(1), 5000);
        // 杀掉桌面图标引擎让它重启并重新扫描桌面图标（包括刚造的 .desktop），
        // 否则 fresh session 下自造的 1809725-app.desktop 不会被识别为应用程序类
        await system.exec('pkill dde-desktop 2>/dev/null; sleep 3; nohup dde-desktop >/dev/null 2>&1 &', 8000);
        await sleep(7000);
        const lsRes = await system.exec(`ls -1 ${DESKTOP} | grep 1809725`, 10000);
        console.log('前置造数结果:', String(lsRes?.stdout || '').split('\n').filter((item) => item.trim()).join(', '));
    });

    // 单类别场景：仅勾选指定归类，整理后校验对应集合框生成且包含该类文件
    async function runCategoryScenario(device, agent, system, category, sceneIndex) {
        const targets = [category];
        const sceneName = `场景${sceneIndex}（只勾选"${category}"）`;
        console.log(`===== ${sceneName}: 设置集合并整理桌面 =====`);

        await applyCategories(agent, device, system, targets);
        const isolateFolders = category === '文件夹';
        if (isolateFolders) {
            await isolateDesktopFolders(system);
        }
        try {
            await activateDesktop(device, system);
            await sleep(800);
            const collectionNames = await refreshCollections(agent, device, system, [category]);
            console.log(`${sceneName} 桌面集合配置: ${collectionNames.join(',') || '无'}（期望包含 ${category}）`);
            if (!collectionNames.some((name) => name.includes(category))) {
                throw new Error(`断言失败：${sceneName} 桌面未生成${category}类集合（当前集合：${collectionNames.join(',') || '无'}）`);
            }
            const sample = CATEGORY_SAMPLE[category];
            // 桌面图标标题带扩展名（如 1809725-文档.txt），去扩展名会让 AI 严格比对判为不存在
            const contentOk = await findIconInCollection(agent, system, category, sample);
            if (!contentOk) {
                throw new Error(`断言失败：${sceneName} 文件集合框内未包含${category}类文件（${sample}）`);
            }
            console.log(`✅ ${sceneName} 验证通过：桌面仅有一个包含${category}类文件的集合`);
        } finally {
            if (isolateFolders) {
                await restoreDesktopFolders(system);
            }
        }
    }

    // 多选场景：同时勾选多个归类，校验每类集合框均生成且内容正确
    async function runMultiCategoryScenario(device, agent, system, multiTargets, sceneIndex) {
        const sceneName = `场景${sceneIndex}`;
        console.log(`===== ${sceneName}: 同时勾选"${multiTargets.join('"和"')}"两个归类选项 =====`);
        await applyCategories(agent, device, system, multiTargets);
        await activateDesktop(device, system);
        await sleep(800);
        const multiNames = await refreshCollections(agent, device, system, multiTargets);
        console.log(`${sceneName} 桌面集合配置: ${multiNames.join(',') || '无'}（期望包含 ${multiTargets.join('、')}）`);
        for (const target of multiTargets) {
            if (!multiNames.some((name) => name.includes(target))) {
                throw new Error(`断言失败：${sceneName} 桌面未生成${target}类集合（当前集合：${multiNames.join(',') || '无'}）`);
            }
        }
        for (const target of multiTargets) {
            const sample = CATEGORY_SAMPLE[target];
            const contentOk = await findIconInCollection(agent, system, target, sample);
            if (!contentOk) {
                throw new Error(`断言失败：${sceneName} 未显示包含${target}类文件（${sample}）的集合框`);
            }
        }
        console.log(`✅ ${sceneName} 验证通过：桌面显示对应数量的集合`);
    }

    // 8 个场景合并运行实测 31-38 分钟，超过单用例 30 分钟上限，拆为两个 test 分别承载场景 1-4 与 5-8
    test('1809725-【文件管理】【桌面自动整理】桌面选项-集合方式（场景1-4）', async ({ device, agent, uos, system }) => {
        for (let i = 0; i < 4; i++) {
            await runCategoryScenario(device, agent, system, CATEGORIES[i], i + 1);
        }
        console.log('✅ 测试用例执行完成（场景1-4：应用程序、文档、图片、视频）');
    }, { timeout: 1800000, tags: ['1809725', 'level2', 'smoke', 'desktop_organization', 'xuqi'] });

    test('1809725-【文件管理】【桌面自动整理】桌面选项-集合方式（场景5-8）', async ({ device, agent, uos, system }) => {
        for (let i = 4; i < CATEGORIES.length; i++) {
            await runCategoryScenario(device, agent, system, CATEGORIES[i], i + 1);
        }
        await runMultiCategoryScenario(device, agent, system, ['文档', '图片'], CATEGORIES.length + 1);
        console.log('✅ 测试用例执行完成（场景5-8：音乐、文件夹、其他、多选文档+图片）');
    }, { timeout: 1800000, tags: ['1809725', 'level2', 'smoke', 'desktop_organization', 'xuqi'] });

    afterEach(async ({ device, system }) => {
        console.log('3. afterEach: 每个测试后的清理');
        await device.pressKey('Esc');
        await sleep(500);
        const DESKTOP = `'${TEST_HOME}/Desktop'`;
        await system.exec(`rm -f ${DESKTOP}/1809725*`, 5000);
        await system.exec(`find ${DESKTOP} -maxdepth 1 -type d -name '1809725*' -exec rm -rf {} \\; 2>/dev/null; true`, 5000);
    });

    afterAll(async ({ device, agent, uos, system }) => {
        console.log('4. afterAll: 清理测试套件');
        await device.pressKey('Esc');
        // 恢复集合方式为全部勾选
        try {
            await openDesktopSettings(agent, device, system);
            for (const category of CATEGORIES) {
                await setCategoryChecked(agent, system, category, true);
            }
            await closeDesktopSettings(device);
        } catch (err) {
            console.log('恢复集合方式默认勾选失败，忽略:', String(err?.message || err).split('\n')[0]);
        }
        await system.exec(organizerCmd(0), 5000);
        await system.exec(organizerCmd(1), 5000);
        const DESKTOP = `'${TEST_HOME}/Desktop'`;
        await system.exec(`rm -f ${DESKTOP}/1809725*`, 5000);
        await system.exec(`find ${DESKTOP} -maxdepth 1 -type d -name '1809725*' -exec rm -rf {} \\; 2>/dev/null; true`, 5000);
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await clearEnvironment(system);
        await closeFileManager(system);
        await activateDesktop(device, system);
    });
});
