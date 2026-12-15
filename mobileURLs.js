Java.perform(function () {
    // ===== تنظیمات =====
    var LOG_ALL = true;        // true = مثل کد اصلی همه‌ی رشته‌ها لاگ شود
    var HOOK_BUILDER = true;   // هوک StringBuilder هم (در اندروید مدرن پرکاربردتر است)

    // (?i) در JS وجود ندارد؛ معادلش فلگ i است
    var URL_RE = /\b(?:https?|wss?|ftp):\/\/[^\s"'<>\\)\]}]+/gi;
    var seen = {};

    function handle(tmp) {
        if (LOG_ALL) {
            console.log("+++++++++++++++++++++++++");
            console.log(tmp);
            console.log("+++++++++++++++++++++++++");
        }
        var m = tmp.match(URL_RE);
        if (m) {
            for (var i = 0; i < m.length; i++) {
                if (!seen[m[i]]) {
                    seen[m[i]] = true;
                    console.log("[URL] " + m[i]);
                }
            }
        }
    }

    function hook(className) {
        Java.use(className).toString.implementation = function () {
            var res = this.toString();
            if (res !== null) {
                handle(res.toString());
            }
            return res;
        };
    }

    hook('java.lang.StringBuffer');
    if (HOOK_BUILDER) hook('java.lang.StringBuilder');
});
