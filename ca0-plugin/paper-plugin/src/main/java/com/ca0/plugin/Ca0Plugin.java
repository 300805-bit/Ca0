package com.ca0.plugin;

import org.bukkit.plugin.java.JavaPlugin;

public class Ca0Plugin extends JavaPlugin {
    private String apiUrl;
    private String apiKey;

    @Override
    public void onEnable(){
        saveDefaultConfig();
        apiUrl = getConfig().getString("api.url", "http://localhost:3000/api/plugin/transfer");
        apiKey = getConfig().getString("api.key", "change-me");
        getLogger().info("Ca0Plugin enabled. API: " + apiUrl);
        // TODO: hook into Vault/economy or listen for /pay events
    }

    @Override
    public void onDisable(){
        getLogger().info("Ca0Plugin disabled");
    }
}
