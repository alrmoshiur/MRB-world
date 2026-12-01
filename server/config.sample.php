<?php
// Copy this file to config.php and fill in your MySQL details.
// config.php must stay on the server only — never put it in the app or in git.
return [
    // On Hostinger, scripts on the same hosting connect best via 'localhost';
    // the other hosts are tried in order if that fails.
    'db_host' => ['localhost', 'YOUR-MYSQL-HOST'],
    'db_port' => 3306,
    'db_name' => 'YOUR_DATABASE',
    'db_user' => 'YOUR_USERNAME',
    'db_pass' => 'YOUR_PASSWORD',
    // Admin password for the dashboard and for connecting a town from the app.
    // Create the hash with:  php -r "echo password_hash('your-password', PASSWORD_DEFAULT);"
    'admin_password_hash' => '',
    // Auto connect: every game can create its own profile (Game ID + secret key) without the admin password.
    'open_registration' => true,
    'registrations_per_day' => 20,   // new profiles allowed per day from one internet address
];
