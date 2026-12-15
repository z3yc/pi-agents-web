# Calculator 示例项目

这是 Pi 企业智能体 Web MVP 的内置示例基线。项目故意包含一个缺陷：

`src/calculator.js` 中的 `add(a, b)` 当前返回 `a - b`，而测试期望它返回两数之和。

用例：

```bash
node --test
```

平台检查模板 `node-test` 会执行同一命令，并把退出码、输出与差异记录为运行证据。
