package app.leasepath

import android.app.Application
import android.content.pm.PackageManager
import androidx.browser.customtabs.CustomTabsIntent

class LeasePathApplication : Application() {

    override fun onCreate() {
        super.onCreate()
    }

    fun isBrowserAvailable(): Boolean {
        return packageManager.resolveActivity(
            CustomTabsIntent.Builder().build().intent,
            PackageManager.MATCH_DEFAULT_ONLY
        ) != null
    }
}