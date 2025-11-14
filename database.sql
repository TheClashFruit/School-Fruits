CREATE DATABASE IF NOT EXISTS `fruits`;
USE `fruits`;

CREATE TABLE `fruits` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100),
  `color` VARCHAR(50),
  `price` DECIMAL(5,2)
);