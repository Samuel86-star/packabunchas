# 本机微信开发工具源码证据

来源：`/Applications/wechatwebdevtools.app/Contents/Resources/app.asar`，Stable 2.02.2608070。只读提取本机安装包，不是外部 GitHub 源码审计。

调取方法：Python 标准库 `struct.unpack("<4I", header)` 读取 ASAR JSON 索引，从 `8 + header[1] + entry.offset` 按 `entry.size` 读取指定模块；原始模块只保存于 `/tmp/wx-sdk-diag/js/`。以下为原文窄范围摘录，未格式化。

## ec47af446e9b00662a56ff4e03114ca8.js

原路径：`app.asar!/js/ec47af446e9b00662a56ff4e03114ca8.js`；原文行号：2；起始字符偏移（0 起）：9569。

完整模块 SHA-256：`c71577102ed25406333d71c13c23e42b5b7a27073d0ac3e70882de025a37b797`。

```js
[e.default.DISPLAY_TYPES.CODECHECKER_CONSOLE]:(n,e,o)=>{const t=`\n    (function() {\n      console.group(\`${new Date}\`)\n      if(\`${o.consoleType}\` === 'warning') {\n        console.warn(\`${o.msg}\`)\n      } else if(\`${o.consoleType}\` === 'error') {\n        console.error(\`${o.msg}\`)\n      } else {\n        console.log(\`${o.msg}\`)\n      }\n      console.groupEnd()\n    })()\n    `;(0,r.executeScript)(n,t)}
```

## d2d45076086982bd799c7ffcbe61b97e.js

原路径：`app.asar!/js/d2d45076086982bd799c7ffcbe61b97e.js`；原文行号：2；起始字符偏移（0 起）：864。

完整模块 SHA-256：`6199d65971e6222fe2372b592eab7c786f9e128d334d0ca40a924f50e7daa30d`。

```js
exports.executeScript=function(){let e=1;return(r,t)=>{r.executeScript({code:`${t}\n//# sourceURL=ide:///console/${e++}\n`,mainWorld:!0})}}();
}(require("licia/lazyImport")(require), require)
```

## da9d95de77b628203ab685582a313e4c.js

原路径：`app.asar!/js/da9d95de77b628203ab685582a313e4c.js`；原文行号：2；起始字符偏移（0 起）：8083。

完整模块 SHA-256：`0521f7f5782fdbe054aa0489323b87e903606adfc71691b5d1ab07f7167961e1`。

```js
doConsole(e,t){const{level:o,period:s}=e,n=this.getLocaleValueByProperty(e,"consoleTitle"),a=this.getLocaleValueByProperty(e,"consoleText"),r="compile"===s?i.default.DISPLAY_TYPES.CODECHECKER_COMPILE_CONSOLE:i.default.DISPLAY_TYPES.CODECHECKER_CONSOLE;t.consoleDisplayDisplay({command:i.default.DISPLAY_INFO,type:r,data:{level:o,title:n,msg:a}}),this.decreaseTimes(e,t)}
```
