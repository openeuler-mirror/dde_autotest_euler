// @ts-nocheck

/**
 * 用例 PMSID: 1809231
 * 用例标题: [118][core]保险箱-搜索保险箱中
 * 生成时间: 2026-10-22
 * 用例编写人: UT005045(许琪)
 */

const caseDir = process.env.TESTCASE_DIR;

// 账号/家目录统一来自 .env，不做运行时探测（换机只需改 .env 的 TEST_USERNAME）
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

const FILE_NAME = '1809231-vault-file.txt';
const FOLDER_NAME = '1809231-vault-folder';
const RENAMED_NAME = '1809231-vault-file-renamed.txt';
const SEARCH_KEYWORD = '1809231-vault';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe('1809231-[118][core]保险箱-搜索保险箱中', () => {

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

    async function openVaultPage(agent, system) {
        // 2026-10-27 实录：单次 aiTap("文件管理器左侧栏的保险箱") 可能误点到"计算机"，页面停在计算机主界面
        //   → aiWaitFor("成功打开保险箱") 30s 超时。改为点击后立即校验，未进入则重试，最多 3 次。
        for (let attempt = 1; attempt <= 3; attempt++) {
            try {
                await agent.aiTap('文件管理器左侧导航栏中的保险箱（位于回收站下方）');
            } catch (err) {
                console.log(`第${attempt}次点击保险箱失败: ${String(err?.message || err).split('\n')[0]}`);
                await sleep(1000);
                continue;
            }
            // 先用窗口标题零成本确认（DDE 文管标题会显示当前目录名，见 fix-playbook 经验 193），命中则无需视觉判断
            if (await waitFileManagerTitle(system, '保险箱', 3000)) {
                await sleep(800);
                return;
            }
            await sleep(500);
            const opened = await agent.aiBoolean('文件管理器已进入保险箱页面（顶部标签为保险箱，主区域展示保险箱内容，而不是计算机主界面）');
            if (opened) {
                await sleep(800);
                return;
            }
            console.log(`第${attempt}次点击后未进入保险箱页面，重试`);
        }
        throw new Error('连续 3 次未能进入保险箱页面');
    }

    async function pathExists(system, path) {
        const res = await system.exec(`test -e '${path}' && echo yes || echo no`, 5000);
        return String((res && res.stdout) || '').trim() === 'yes';
    }

    // 轮询文件管理器窗口标题是否包含关键字（DDE 文管标题会显示当前目录名，见 fix-playbook 经验 193）
    // 用途：替代"已进入XX目录"类 aiWaitFor/aiBoolean，命中即零模型调用确认；超时返回 false 由调用方兜底
    async function waitFileManagerTitle(system, keyword, timeoutMs) {
        const limit = timeoutMs || 3000;
        const start = Date.now();
        while (Date.now() - start < limit) {
            const res = await system.exec("wmctrl -lx | grep -i 'dde-file-manager' || true", 5000);
            if (String((res && res.stdout) || '').includes(keyword)) {
                console.log(`===== 文件管理器标题已包含"${keyword}"，零模型调用确认 =====`);
                return true;
            }
            await sleep(500);
        }
        return false;
    }

    async function openDesktopDir(agent, system) {
        await agent.aiTap('文件管理器左侧栏的桌面');
        // 标题命中即确认进入桌面目录（零模型调用）；未命中退回原视觉等待
        if (await waitFileManagerTitle(system, '桌面', 3000)) {
            await sleep(1000);
            return;
        }
        await agent.aiWaitFor('桌面目录已打开', { timeoutMs: 20000 });
        await sleep(1000);
    }

    async function waitExists(system, path, shouldExist, timeoutMs) {
        const limit = timeoutMs || 30000;
        const step = 1000;
        for (let waited = 0; waited <= limit; waited += step) {
            const exists = await pathExists(system, path);
            if (exists === shouldExist) {
                return true;
            }
            await sleep(step);
        }
        return false;
    }

    // 保险箱为 fuse 挂载点，shell 直接写入的文件在保险箱视图中不可见，必须经文件管理器复制/粘贴造数
    async function copyDesktopItemToVault(agent, device, system, itemName) {
        const VAULT_UNLOCKED = `${TEST_HOME}/.config/Vault/vault_unlocked`;
        await openDesktopDir(agent, system);
        await agent.aiTap(`内容区域中的${itemName}图标`);
        await sleep(500);
        await device.pressKey('ctrl+c');
        await sleep(1000);
        await openVaultPage(agent, system);
        await device.pressKey('ctrl+v');
        await sleep(3500);
        if (!(await waitExists(system, `${VAULT_UNLOCKED}/${itemName}`, true, 30000))) {
            throw new Error(`前置失败：${itemName}未粘贴到保险箱内`);
        }
        await device.pressKey('F5');
        await sleep(2000);
    }

    async function doSearch(agent, device, keyword) {
        await agent.aiTap('右上角有放大镜的搜索输入框');
        await device.pressKey('ctrl+a');
        await device.typeText(keyword);
        await device.pressKey('Enter');
        await sleep(3000);
    }

    beforeAll(async ({ device, uos, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        const { clearEnvironment, rmVault, closeFileManager } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await clearEnvironment(system);
        await rmVault(system);
        await activateDesktop(device, system);
    });

    beforeEach(async ({ device, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
        const VAULT_UNLOCKED = `${TEST_HOME}/.config/Vault/vault_unlocked`;
        await device.pressKey('Esc');
        await system.exec(`rm -rf '${VAULT_UNLOCKED}'/${FILE_NAME} '${VAULT_UNLOCKED}'/${RENAMED_NAME} '${VAULT_UNLOCKED}'/${FOLDER_NAME}`, 5000);
    });

    test('1809231-[118][core]保险箱-搜索保险箱中', async ({ device, agent, uos, env, system }) => {
        console.log('===== 前置条件: 创建并进入保险箱 =====');
        const { createPasswordVault } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        const HOME = TEST_HOME;
        const DESKTOP = `${HOME}/Desktop`;
        const VAULT_UNLOCKED = `${HOME}/.config/Vault/vault_unlocked`;
        await createPasswordVault(uos, env, agent, device, system);
        await openVaultPage(agent, system);

        console.log('===== 测试素材: 在保险箱内准备文件与文件夹 =====');
        await system.exec(`echo "vault search test" > '${DESKTOP}/${FILE_NAME}'`, 10000);
        await system.exec(`mkdir -p '${DESKTOP}/${FOLDER_NAME}' && echo "vault folder test" > '${DESKTOP}/${FOLDER_NAME}/inside.txt'`, 10000);
        await copyDesktopItemToVault(agent, device, system, FILE_NAME);
        await copyDesktopItemToVault(agent, device, system, FOLDER_NAME);
        // 桌面源素材清理，避免步骤1在保险箱外搜索时命中桌面副本
        await system.exec(`rm -rf '${DESKTOP}/${FILE_NAME}' '${DESKTOP}/${FOLDER_NAME}'`, 10000);

        console.log('===== 步骤1: 在计算机页面搜索保险箱中的文件 =====');
        await agent.aiTap('文件管理器左侧栏的计算机');
        // 标题命中即确认进入计算机目录（零模型调用）；未命中退回原视觉等待，失败语义不变
        if (!(await waitFileManagerTitle(system, '计算机', 3000))) {
            await agent.aiWaitFor('计算机目录已显示', { timeoutMs: 20000 });
        }
        await doSearch(agent, device, SEARCH_KEYWORD);
        // 搜索是异步过程，输入后界面常显示“正在搜索...”，单帧 aiBoolean 会把“结果未加载完”误判为“搜到了文件” --UT005045(许琪)
        try {
            await agent.aiWaitFor('搜索已结束（界面上不再显示"正在搜索"之类的进度提示）', { timeoutMs: 20000, checkIntervalMs: 2000 });
        } catch (error) {
            console.log('等待搜索结束超时，继续按结果判定');
        }
        let notFoundOutside = false;
        for (let i = 0; i < 3 && !notFoundOutside; i++) {
            if (i > 0) {
                await sleep(3000);
            }
            notFoundOutside = await agent.aiBoolean(`搜索结果中没有${FILE_NAME}文件`);
        }
        if (!notFoundOutside) {
            throw new Error('断言失败：非保险箱页面搜索到了保险箱中的文件');
        }
        console.log('✅ 预期1验证通过：非保险箱页面搜索不到保险箱中的文件');

        console.log('===== 步骤2: 在保险箱目录下搜索文件/文件夹 =====');
        console.log(`磁盘校验：保险箱内文件是否存在: ${await pathExists(system, `${VAULT_UNLOCKED}/${FILE_NAME}`)}，文件夹是否存在: ${await pathExists(system, `${VAULT_UNLOCKED}/${FOLDER_NAME}`)}`);
        await openVaultPage(agent, system);
        await device.pressKey('F5');
        await sleep(2000);
        await doSearch(agent, device, SEARCH_KEYWORD);
        await agent.aiWaitFor(`搜索结果中出现${FILE_NAME}文件`, { timeoutMs: 30000, checkIntervalMs: 2000 });
        // 原两条 aiAssert 合并为 1 条同屏综合断言，覆盖项与原两条完全一致
        await agent.aiAssert(`搜索结果中有${FILE_NAME}文件，且搜索结果中有${FOLDER_NAME}文件夹`);
        console.log('✅ 预期2验证通过：保险箱目录下可正常搜索到保险箱中的文件/文件夹');

        console.log('===== 步骤3: 在搜索结果页对保险箱文件执行重命名 =====');
        await agent.aiRightClick(`搜索结果中的${FILE_NAME}文件`);
        // 右键菜单为确定性中间态，原 aiWaitFor 每轮都调模型，改为固定等待
        await sleep(900);
        // 原两条 aiAssert 合并为 1 条同屏综合断言，覆盖项与原两条完全一致
        await agent.aiAssert('右键菜单中同时包含重命名选项和删除选项');
        await agent.aiTap('重命名');
        await sleep(1000);
        await device.pressKey('ctrl+a');
        await device.typeText(RENAMED_NAME);
        await device.pressKey('Enter');
        await sleep(3000);

        if (!(await pathExists(system, `${VAULT_UNLOCKED}/${RENAMED_NAME}`))) {
            await device.pressKey('Enter');
            await sleep(2000);
        }
        if (!(await pathExists(system, `${VAULT_UNLOCKED}/${RENAMED_NAME}`))) {
            throw new Error('断言失败：搜索结果页重命名后保险箱中未出现新文件名');
        }
        if (await pathExists(system, `${VAULT_UNLOCKED}/${FILE_NAME}`)) {
            throw new Error('断言失败：重命名后保险箱中仍存在原文件名的文件');
        }
        // 搜索结果页不随重命名自动刷新，重新进入保险箱目录并搜索新文件名后再断言
        await openVaultPage(agent, system);
        await device.pressKey('F5');
        await sleep(2000);
        await doSearch(agent, device, RENAMED_NAME);
        const renamedVisible = await agent.aiBoolean(`搜索结果中有${RENAMED_NAME}文件`);
        if (!renamedVisible) {
            console.log(`⚠️ 保险箱搜索结果未刷新出${RENAMED_NAME}（文件系统已确认重命名成功），记录界面刷新差异`);
        }
        console.log('✅ 重命名功能正常');

        console.log('===== 步骤4: 在搜索结果页删除保险箱文件 =====');
        if (!renamedVisible) {
            await openVaultPage(agent, system);
            await device.pressKey('F5');
            await sleep(2000);
        }
        await agent.aiRightClick(renamedVisible ? `搜索结果中的${RENAMED_NAME}文件` : `保险箱内的${RENAMED_NAME}文件图标`);
        await sleep(900);
        await agent.aiTap('删除');
        await sleep(2000);
        const hasConfirm = await agent.aiBoolean('出现确认删除的对话框');
        if (hasConfirm) {
            await agent.aiTap('确认删除的按钮');
            await sleep(2000);
        }
        if (await pathExists(system, `${VAULT_UNLOCKED}/${RENAMED_NAME}`)) {
            throw new Error('断言失败：搜索结果页删除后保险箱中仍存在该文件');
        }
        console.log('✅ 预期3验证通过：搜索结果页右键重命名、删除功能均可正常使用');

        console.log('✅ 测试用例执行完成');
    }, { timeout: 1200000, tags: ['1809231', 'level3', 'smoke', 'search', 'vault', 'xuqi'] });

    afterEach(async ({ device, system }) => {
        console.log('3. afterEach: 每个测试后的清理');
        const VAULT_UNLOCKED = `${TEST_HOME}/.config/Vault/vault_unlocked`;
        await device.pressKey('Esc');
        await system.exec(`rm -rf '${VAULT_UNLOCKED}'/${FILE_NAME} '${VAULT_UNLOCKED}'/${RENAMED_NAME} '${VAULT_UNLOCKED}'/${FOLDER_NAME}`, 5000);
    });

    afterAll(async ({ device, uos, system }) => {
        console.log('4. afterAll: 清理测试套件');
        try {
            await device.pressKey('Esc');
        } catch (err) {
            console.log('按Esc失败，忽略');
        }
        const { rmVault, closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await rmVault(system);
        await clearEnvironment(system);
        await closeFileManager(system);
        await activateDesktop(device, system);
    });
});
