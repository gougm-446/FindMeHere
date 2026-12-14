# FindMeHere 源码恢复说明

- 恢复时间：2026-11-26
- 恢复来源为本机历史开发会话
- 恢复方式：按时间顺序重放成功的 Read、Write、Edit 记录，并应用一次“圈层”→“圈子”的全量文本替换
- 恢复文件：62 个
- 已应用：88 次完整写入、256 次局部修改、437 次完整读取同步
- 最后文件操作记录：2026-05-28T03:53:14.005Z

## 注意

这是根据开发会话重建的源码，不是原目录的逐字节备份。`dist`、`node_modules`、未在会话中读取或写入的静态资源，以及锁文件不在恢复范围内。编译和运行验证需要重新执行。

## 当前验证（2026-11-26）

- 使用 Node 20.20.2 安装依赖成功，生成 `package-lock.json`。
- `npm run build:weapp` 执行成功，Taro 4.3.3 / Webpack 编译通过。
- 已生成 `dist/`，包含 9 个页面及自定义 TabBar。
- `tsc --noEmit --skipLibCheck` 仍有 5 项源码类型问题：4 个未使用导入/变量，以及圈子详情页 1 个 Tab 参数类型问题。它们未阻塞本次 Taro 构建，恢复阶段未修改这些业务源码。
- 尚未进行微信开发者工具登录态、云数据库读写和真机验证。

## 重新运行

```bash
cd findmehere
source "$HOME/.nvm/nvm.sh"
nvm use 20
npm ci
npm run build:weapp
```

在微信开发者工具中导入项目根目录。公开基线已移除原 AppID 和旧云环境，配置说明见 [README](README.md)。
