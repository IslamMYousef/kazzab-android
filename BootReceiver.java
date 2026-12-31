package com.islam.kazzab;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        try {
            if (Notifier.enabled(context)) Notifier.schedule(context);
        } catch (Exception e) { }
    }
}
