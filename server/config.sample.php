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
];
