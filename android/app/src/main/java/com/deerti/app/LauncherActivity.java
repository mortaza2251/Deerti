package com.deerti.app;

import android.content.Intent;
import android.content.pm.ResolveInfo;

import androidx.browser.customtabs.CustomTabsService;

import com.google.androidbrowserhelper.trusted.SessionStore;
import com.google.androidbrowserhelper.trusted.SharedPreferencesTokenStore;
import com.google.androidbrowserhelper.trusted.TwaLauncher;

/** يفتح ديرتي بملء الشاشة عبر متصفح الجوال (Trusted Web Activity). */
public class LauncherActivity extends com.google.androidbrowserhelper.trusted.LauncherActivity {
    private static final String CHROME = "com.android.chrome";

    /** نفضّل كروم إذا كان موجوداً: متصفح سامسونج يغيّر ألوان التطبيق في الوضع الليلي. */
    @Override
    protected TwaLauncher createTwaLauncher() {
        if (!chromeSupportsTwa()) return super.createTwaLauncher();
        return new TwaLauncher(this, CHROME, SessionStore.makeSessionId(getTaskId()),
                new SharedPreferencesTokenStore(this));
    }

    private boolean chromeSupportsTwa() {
        Intent service = new Intent(CustomTabsService.ACTION_CUSTOM_TABS_CONNECTION).setPackage(CHROME);
        for (ResolveInfo info : getPackageManager().queryIntentServices(service,
                android.content.pm.PackageManager.GET_RESOLVED_FILTER)) {
            if (info.filter != null
                    && info.filter.hasCategory(CustomTabsService.TRUSTED_WEB_ACTIVITY_CATEGORY)) return true;
        }
        return false;
    }
}
