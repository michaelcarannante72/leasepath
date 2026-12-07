package app.leasepath

import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceError
import android.widget.Button
import androidx.appcompat.app.AppCompatActivity
import androidx.browser.customtabs.CustomTabsIntent
import com.google.androidbrowserhelper.trusted.LauncherActivity as TrustedLauncherActivity

class LauncherActivity : TrustedLauncherActivity() {

    private lateinit var offlineView: View
    private lateinit var webView: WebView
    private var isOffline = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Check if we have a TWA-capable browser
        if (!isBrowserAvailable()) {
            // No Chrome or TWA-capable browser - launch in Custom Tab
            launchCustomTab()
            finish()
            return
        }

        // Set up offline detection
        setupOfflineView()
    }

    private fun isBrowserAvailable(): Boolean {
        return packageManager.resolveActivity(
            CustomTabsIntent.Builder().build().intent,
            PackageManager.MATCH_DEFAULT_ONLY
        ) != null
    }

    private fun setupOfflineView() {
        // Inflate the offline view
        offlineView = layoutInflater.inflate(R.layout.offline_screen, null)
        val retryButton = offlineView.findViewById<Button>(R.id.retry_button)
        val helpButton = offlineView.findViewById<Button>(R.id.help_button)

        retryButton.setOnClickListener { checkConnection() }
        helpButton.setOnClickListener { openHelpResources() }

        // Add to the content view
        val contentView = findViewById<View>(android.R.id.content)
        (contentView as? ViewGroup)?.addView(offlineView)
        offlineView.visibility = View.GONE
    }

    private fun checkConnection() {
        // Try to load a lightweight resource
        webView = WebView(this).apply {
            webViewClient = object : WebViewClient() {
                override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                    // Still offline
                    isOffline = true
                    runOnUiThread { showOfflineScreen() }
                }

                override fun onPageFinished(view: WebView, url: String) {
                    // Online!
                    isOffline = false
                    runOnUiThread { hideOfflineScreen() }
                }
            }
            settings.javaScriptEnabled = false
            loadUrl("https://leasepath.app/")
        }
    }

    private fun showOfflineScreen() {
        offlineView.visibility = View.VISIBLE
    }

    private fun hideOfflineScreen() {
        offlineView.visibility = View.GONE
    }

    private fun launchCustomTab() {
        val customTabsIntent = CustomTabsIntent.Builder()
            .setToolbarColor(resources.getColor(R.color.colorPrimary))
            .setShowTitle(false)
            .build()
        customTabsIntent.launchUrl(this, Uri.parse("https://leasepath.app/"))
    }

    private fun openHelpResources() {
        val intent = Intent(this, TrustedLauncherActivity::class.java)
        intent.data = Uri.parse("https://leasepath.app/#/resources")
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        startActivity(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        // Handle deep links
        intent.data?.let { uri ->
            if (uri.host == "leasepath.app") {
                // The TWA will handle the navigation
            }
        }
    }
}