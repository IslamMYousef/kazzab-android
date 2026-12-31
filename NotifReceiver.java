package com.islam.kazzab;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class NotifReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        try { Notifier.tick(context); } catch (Exception e) { }
    }
}
