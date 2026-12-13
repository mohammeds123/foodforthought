-- =============================================================================
-- 01_foodforthought.sql
-- Rebuilds the whole FoodForThought database: tables, stored procedures, the
-- nightly event and seed data. Safe to re-run; it drops and recreates
-- everything, so any data you added is lost.
--
-- Run 00_create_database.sql once first, then (as root):
--   mysql -u root foodforthought < db/01_foodforthought.sql
-- Needs the mysql command-line client because of the DELIMITER lines.
-- =============================================================================

USE foodforthought;


-- =============================================================================
-- 1. Tables
-- 19 relations from the FoodForThought relational model / EERD.
-- =============================================================================

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS PACKED_FROM;
DROP TABLE IF EXISTS PICKUP;
DROP TABLE IF EXISTS DELIVERY;
DROP TABLE IF EXISTS FULFILLMENT;
DROP TABLE IF EXISTS INVENTORY_LOT;
DROP TABLE IF EXISTS SIGN_UP;
DROP TABLE IF EXISTS SHIFT;
DROP TABLE IF EXISTS VOLUNTEER_SKILL;
DROP TABLE IF EXISTS HAMPER;
DROP TABLE IF EXISTS TAGGED_AS;
DROP TABLE IF EXISTS REQUIRES;
DROP TABLE IF EXISTS DONATION;
DROP TABLE IF EXISTS DIETARY_NEED;
DROP TABLE IF EXISTS STORAGE_LOCATION;
DROP TABLE IF EXISTS FOOD_ITEM;
DROP TABLE IF EXISTS HOUSEHOLD;
DROP TABLE IF EXISTS VOLUNTEER;
DROP TABLE IF EXISTS STAFF;
DROP TABLE IF EXISTS DONOR;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------------
-- Independent entities
-- ---------------------------------------------------------------------------

CREATE TABLE DONOR (
    Donor_ID INT NOT NULL AUTO_INCREMENT,
    Donor_Name VARCHAR(100) NOT NULL,
    Donor_Type VARCHAR(50),
    Email VARCHAR(100),
    Phone VARCHAR(15),
    CONSTRAINT pk_donor PRIMARY KEY (Donor_ID)
);

CREATE TABLE STAFF (
    Staff_ID INT NOT NULL AUTO_INCREMENT,
    Staff_Name VARCHAR(100) NOT NULL,
    Position VARCHAR(50),
    Email VARCHAR(100),
    Phone VARCHAR(15),
    CONSTRAINT pk_staff PRIMARY KEY (Staff_ID)
);

CREATE TABLE VOLUNTEER (
    Volunteer_ID INT NOT NULL AUTO_INCREMENT,
    Volunteer_Name VARCHAR(100) NOT NULL,
    Start_Date DATE,
    Email VARCHAR(100),
    Phone VARCHAR(15),
    CONSTRAINT pk_volunteer PRIMARY KEY (Volunteer_ID)
);

CREATE TABLE HOUSEHOLD (
    Household_ID INT NOT NULL AUTO_INCREMENT,
    Contact_Name VARCHAR(100) NOT NULL,
    Phone VARCHAR(15),
    Email VARCHAR(100),
    Street VARCHAR(255),
    City VARCHAR(100),
    Postal_Code VARCHAR(10),
    Registration_Date DATE,
    Duplicate_Flag BOOLEAN DEFAULT FALSE,
    Household_Size INT,
    CONSTRAINT pk_household PRIMARY KEY (Household_ID),
    CONSTRAINT chk_household_size CHECK (Household_Size IS NULL OR Household_Size > 0)
);

CREATE TABLE FOOD_ITEM (
    Item_ID INT NOT NULL AUTO_INCREMENT,
    Item_Name VARCHAR(100) NOT NULL,
    Food_Category VARCHAR(50),
    Storage_Type VARCHAR(50),
    Low_Stock_Threshold INT,
    CONSTRAINT pk_food_item PRIMARY KEY (Item_ID),
    CONSTRAINT chk_low_stock CHECK (Low_Stock_Threshold IS NULL OR Low_Stock_Threshold >= 0)
);

CREATE TABLE STORAGE_LOCATION (
    Location_ID INT NOT NULL AUTO_INCREMENT,
    Location_Name VARCHAR(100) NOT NULL,
    Storage_Type VARCHAR(50),
    CONSTRAINT pk_storage_location PRIMARY KEY (Location_ID)
);

CREATE TABLE DIETARY_NEED (
    Need_Name VARCHAR(50) NOT NULL,
    Need_Type VARCHAR(50),
    CONSTRAINT pk_dietary_need PRIMARY KEY (Need_Name)
);

-- ---------------------------------------------------------------------------
-- 1:N from Donor / Staff. Donor_ID and Staff_ID are NOT NULL (total participation).
-- Do not CASCADE-delete donations if a person row is removed.
-- ---------------------------------------------------------------------------

CREATE TABLE DONATION (
    Donation_ID INT NOT NULL AUTO_INCREMENT,
    Date_Received DATE,
    Donation_Type VARCHAR(50),
    Fund_Amount DECIMAL(10, 2),
    Donor_ID INT NOT NULL,
    Staff_ID INT NOT NULL,
    CONSTRAINT pk_donation PRIMARY KEY (Donation_ID),
    CONSTRAINT fk_donation_donor
        FOREIGN KEY (Donor_ID) REFERENCES DONOR (Donor_ID)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_donation_staff
        FOREIGN KEY (Staff_ID) REFERENCES STAFF (Staff_ID)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_fund_amount CHECK (Fund_Amount IS NULL OR Fund_Amount >= 0),
    CONSTRAINT chk_donation_type CHECK (Donation_Type IN ('Food', 'Funds', 'Mixed'))
);

CREATE TABLE REQUIRES (
    Household_ID INT NOT NULL,
    Need_Name VARCHAR(50) NOT NULL,
    CONSTRAINT pk_requires PRIMARY KEY (Household_ID, Need_Name),
    CONSTRAINT fk_requires_household
        FOREIGN KEY (Household_ID) REFERENCES HOUSEHOLD (Household_ID)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_requires_need
        FOREIGN KEY (Need_Name) REFERENCES DIETARY_NEED (Need_Name)
        ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE TABLE TAGGED_AS (
    Item_ID INT NOT NULL,
    Need_Name VARCHAR(50) NOT NULL,
    CONSTRAINT pk_tagged_as PRIMARY KEY (Item_ID, Need_Name),
    CONSTRAINT fk_tagged_item
        FOREIGN KEY (Item_ID) REFERENCES FOOD_ITEM (Item_ID)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_tagged_need
        FOREIGN KEY (Need_Name) REFERENCES DIETARY_NEED (Need_Name)
        ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE TABLE HAMPER (
    Hamper_ID INT NOT NULL AUTO_INCREMENT,
    Build_Date DATE,
    Household_ID INT NOT NULL,
    Staff_ID INT NOT NULL,
    CONSTRAINT pk_hamper PRIMARY KEY (Hamper_ID),
    CONSTRAINT fk_hamper_household
        FOREIGN KEY (Household_ID) REFERENCES HOUSEHOLD (Household_ID)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_hamper_staff
        FOREIGN KEY (Staff_ID) REFERENCES STAFF (Staff_ID)
        ON UPDATE CASCADE ON DELETE RESTRICT
);

-- Multivalued Skills on VOLUNTEER -> Volunteer_Skill(Volunteer_ID, Skill)
CREATE TABLE VOLUNTEER_SKILL (
    Volunteer_ID INT NOT NULL,
    Skill VARCHAR(50) NOT NULL,
    CONSTRAINT pk_volunteer_skill PRIMARY KEY (Volunteer_ID, Skill),
    CONSTRAINT fk_skill_volunteer
        FOREIGN KEY (Volunteer_ID) REFERENCES VOLUNTEER (Volunteer_ID)
        ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE TABLE SHIFT (
    Shift_ID INT NOT NULL AUTO_INCREMENT,
    Shift_Date DATE,
    Start_Time TIME,
    End_Time TIME,
    Duty VARCHAR(100),
    Staff_ID INT NOT NULL,
    CONSTRAINT pk_shift PRIMARY KEY (Shift_ID),
    CONSTRAINT fk_shift_staff
        FOREIGN KEY (Staff_ID) REFERENCES STAFF (Staff_ID)
        ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE SIGN_UP (
    Volunteer_ID INT NOT NULL,
    Shift_ID INT NOT NULL,
    CONSTRAINT pk_sign_up PRIMARY KEY (Volunteer_ID, Shift_ID),
    CONSTRAINT fk_signup_volunteer
        FOREIGN KEY (Volunteer_ID) REFERENCES VOLUNTEER (Volunteer_ID)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_signup_shift
        FOREIGN KEY (Shift_ID) REFERENCES SHIFT (Shift_ID)
        ON UPDATE CASCADE ON DELETE CASCADE
);

-- Weak entity: identifying owner Donation + partial key Lot_Line_No.
-- Item_ID and Location_ID are NOT NULL (total participation).
CREATE TABLE INVENTORY_LOT (
    Donation_ID INT NOT NULL,
    Lot_Line_No INT NOT NULL,
    Quantity_On_Hand INT NOT NULL,
    Expiry_Date DATE,
    Lot_Status VARCHAR(50),
    Item_ID INT NOT NULL,
    Location_ID INT NOT NULL,
    CONSTRAINT pk_inventory_lot PRIMARY KEY (Donation_ID, Lot_Line_No),
    CONSTRAINT fk_lot_donation
        FOREIGN KEY (Donation_ID) REFERENCES DONATION (Donation_ID)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_lot_item
        FOREIGN KEY (Item_ID) REFERENCES FOOD_ITEM (Item_ID)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_lot_location
        FOREIGN KEY (Location_ID) REFERENCES STORAGE_LOCATION (Location_ID)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_qty_on_hand CHECK (Quantity_On_Hand >= 0),
    CONSTRAINT chk_lot_status CHECK (Lot_Status IN ('Available', 'Depleted', 'Expired'))
);

CREATE TABLE PACKED_FROM (
    Hamper_ID INT NOT NULL,
    Donation_ID INT NOT NULL,
    Lot_Line_No INT NOT NULL,
    Quantity_Taken INT NOT NULL,
    CONSTRAINT pk_packed_from PRIMARY KEY (Hamper_ID, Donation_ID, Lot_Line_No),
    CONSTRAINT fk_packed_hamper
        FOREIGN KEY (Hamper_ID) REFERENCES HAMPER (Hamper_ID)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_packed_lot
        FOREIGN KEY (Donation_ID, Lot_Line_No)
        REFERENCES INVENTORY_LOT (Donation_ID, Lot_Line_No)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_qty_taken CHECK (Quantity_Taken > 0)
);

CREATE TABLE FULFILLMENT (
    Fulfillment_ID INT NOT NULL AUTO_INCREMENT,
    Status VARCHAR(50),
    Scheduled_Date DATE,
    Hamper_ID INT NOT NULL,
    CONSTRAINT pk_fulfillment PRIMARY KEY (Fulfillment_ID),
    CONSTRAINT fk_fulfillment_hamper
        FOREIGN KEY (Hamper_ID) REFERENCES HAMPER (Hamper_ID)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_fulfillment_status CHECK (Status IN ('Scheduled', 'Succeeded', 'Failed'))
);

-- Disjoint total specialization (Option 8A): every Fulfillment_ID is in
-- exactly one of PICKUP or DELIVERY. The XOR across tables is enforced by
-- sp_create_pickup / sp_create_delivery (section 2), not by a FK.

CREATE TABLE PICKUP (
    Fulfillment_ID INT NOT NULL,
    Pickup_Time TIME,
    Collector_Type VARCHAR(50),
    Proxy_Name VARCHAR(100),
    CONSTRAINT pk_pickup PRIMARY KEY (Fulfillment_ID),
    CONSTRAINT fk_pickup_fulfillment
        FOREIGN KEY (Fulfillment_ID) REFERENCES FULFILLMENT (Fulfillment_ID)
        ON UPDATE CASCADE ON DELETE CASCADE,
    -- Also limits Collector_Type to 'Household', 'Proxy' or NULL.
    CONSTRAINT chk_proxy_name CHECK (
        (Collector_Type = 'Proxy' AND Proxy_Name IS NOT NULL)
        OR (Collector_Type = 'Household' AND Proxy_Name IS NULL)
        OR Collector_Type IS NULL
    )
);

CREATE TABLE DELIVERY (
    Fulfillment_ID INT NOT NULL,
    Departure_Time TIME,
    Arrival_Time TIME,
    Driver_Staff_ID INT,
    Driver_Volunteer_ID INT,
    CONSTRAINT pk_delivery PRIMARY KEY (Fulfillment_ID),
    CONSTRAINT fk_delivery_fulfillment
        FOREIGN KEY (Fulfillment_ID) REFERENCES FULFILLMENT (Fulfillment_ID)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_delivery_staff
        FOREIGN KEY (Driver_Staff_ID) REFERENCES STAFF (Staff_ID)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_delivery_volunteer
        FOREIGN KEY (Driver_Volunteer_ID) REFERENCES VOLUNTEER (Volunteer_ID)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT chk_one_driver CHECK (
        (Driver_Staff_ID IS NULL) <> (Driver_Volunteer_ID IS NULL)
    )
);


-- =============================================================================
-- 2. Stored procedures
-- The rules that constraints alone cannot enforce. Each is dropped and
-- recreated. Express should only CALL these; it should not implement the
-- same rules.
-- =============================================================================

DROP PROCEDURE IF EXISTS sp_build_hamper;
DROP PROCEDURE IF EXISTS sp_create_pickup;
DROP PROCEDURE IF EXISTS sp_create_delivery;
DROP PROCEDURE IF EXISTS sp_record_pickup;
DROP PROCEDURE IF EXISTS sp_record_delivery;
DROP PROCEDURE IF EXISTS sp_confirm_shift;
DROP PROCEDURE IF EXISTS sp_low_stock;

DELIMITER $$

-- Staff builds a hamper for a household
CREATE PROCEDURE sp_build_hamper(
    IN p_household_id INT,
    IN p_staff_id INT
)
BEGIN
    DECLARE v_hamper_id INT;

    -- Roll back if error occurs
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    -- Check whether household and staff exists
    IF NOT EXISTS (SELECT 1 FROM HOUSEHOLD WHERE Household_ID = p_household_id) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'household does not exist';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM STAFF WHERE Staff_ID = p_staff_id) THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'staff does not exist';
    END IF;

    -- Start transaction
    START TRANSACTION;

    INSERT INTO HAMPER (Build_Date, Household_ID, Staff_ID)
    VALUES (CURDATE(), p_household_id, p_staff_id);

    SET v_hamper_id = LAST_INSERT_ID();

    -- Add eligible inventory lots to hamper
    INSERT INTO PACKED_FROM (Hamper_ID, Donation_ID, Lot_Line_No, Quantity_Taken)

    SELECT v_hamper_id, IL.Donation_ID, IL.Lot_Line_No, 1
    FROM INVENTORY_LOT AS IL
    JOIN FOOD_ITEM AS FI ON IL.Item_ID = FI.Item_ID
    WHERE IL.Quantity_On_Hand > 0
    AND IL.Lot_Status = 'Available'
    AND (IL.Expiry_Date IS NULL OR IL.Expiry_Date > CURDATE())

    -- Checking dietary requirements
    AND NOT EXISTS ( -- Checks whether there are missing dietary requirements for household
        SELECT 1 
        FROM REQUIRES AS R
        WHERE R.Household_ID = p_household_id
        AND NOT EXISTS ( -- Checks whether food item is missing dietary tag required by household
            SELECT 1
            FROM TAGGED_AS AS T
            WHERE T.Item_ID = FI.Item_ID
            AND T.Need_Name = R.Need_Name
        )
    );

    IF ROW_COUNT() = 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'No eligible inventory available';
    END IF;

    -- Reducing inventory quantity after packing hamper
    UPDATE INVENTORY_LOT AS IL
    JOIN PACKED_FROM AS PF ON IL.Donation_ID = PF.Donation_ID AND IL.Lot_Line_No = PF.Lot_Line_No
    SET IL.Lot_Status = CASE
            WHEN IL.Quantity_On_Hand - PF.Quantity_Taken = 0
            THEN 'Depleted'
            ELSE IL.Lot_Status
        END,
        IL.Quantity_On_Hand = IL.Quantity_On_Hand - PF.Quantity_Taken
    WHERE PF.Hamper_ID = v_hamper_id;

    COMMIT; -- Commit transaction if all operations succeed (Permanent changes to the database)

END $$

-- Creates a FULFILLMENT row plus the PICKUP subclass 
CREATE PROCEDURE sp_create_pickup(
    IN p_hamper_id INT,
    IN p_scheduled_date DATE,
    IN p_pickup_time TIME,
    IN p_collector_type VARCHAR(50),
    IN p_proxy_name VARCHAR(100)
)
BEGIN
    DECLARE v_pickup_id INT; -- local variable to store the generated Fulfillment_ID

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK; -- Roll back the transaction if an error occurs
        RESIGNAL; -- Re-throw the exception to propagate the error
    END;

    START TRANSACTION;

    INSERT INTO FULFILLMENT (Status, Scheduled_Date, Hamper_ID)
    VALUES ('Scheduled', p_scheduled_date, p_hamper_id);

    SET v_pickup_id = LAST_INSERT_ID();

    INSERT INTO PICKUP (Fulfillment_ID, Pickup_Time, Collector_Type, Proxy_Name)
    VALUES (v_pickup_id, p_pickup_time, p_collector_type, p_proxy_name);

    COMMIT;

END $$

-- Creates a FULFILLMENT row plus the DELIVERY subclass
CREATE PROCEDURE sp_create_delivery(
    IN p_hamper_id INT,
    IN p_scheduled_date DATE,
    IN p_departure_time TIME,
    IN p_arrival_time TIME,
    IN p_driver_staff_id INT,
    IN p_driver_volunteer_id INT
)
BEGIN

    DECLARE v_fulfillment_id INT; -- local variable to store the generated Fulfillment_ID
    
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK; -- Roll back the transaction if an error occurs
        RESIGNAL; -- Re-throw the exception to propagate the error
    END;

    -- Check that exactly one driver is provided
    IF (p_driver_staff_id IS NULL AND p_driver_volunteer_id IS NULL) OR (p_driver_staff_id IS NOT NULL AND p_driver_volunteer_id IS NOT NULL) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'exactly one driver must be provided';
    END IF;

    -- Check if hamper exists
    IF NOT EXISTS (SELECT 1 FROM HAMPER WHERE Hamper_ID = p_hamper_id) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'hamper does not exist';
    END IF;

    START TRANSACTION;

    -- Insert into FULFILLMENT table
    INSERT INTO FULFILLMENT (Status, Scheduled_Date, Hamper_ID)
    VALUES ('Scheduled', p_scheduled_date, p_hamper_id);

    SET v_fulfillment_id = LAST_INSERT_ID(); -- Get the generated Fulfillment_ID

    INSERT INTO DELIVERY (Fulfillment_ID, Departure_Time, Arrival_Time, Driver_Staff_ID, Driver_Volunteer_ID)
    VALUES (v_fulfillment_id, p_departure_time, p_arrival_time, p_driver_staff_id, p_driver_volunteer_id);

    COMMIT; -- Commit transaction

END $$

-- Marks a pickup attempt succeeded/failed -> CALL sp_record_pickup(1, 'Succeeded')
CREATE PROCEDURE sp_record_pickup(
    IN p_fulfillment_id INT,
    IN p_status VARCHAR(50)
)
BEGIN

    DECLARE v_hamper_id INT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    -- Validate Status (Might change later, if we decide to use ENUM for p_status )
    IF p_status IS NULL OR p_status NOT IN ('Succeeded', 'Failed') THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Invalid pickup status';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM FULFILLMENT AS F
        JOIN PICKUP AS P 
        ON F.Fulfillment_ID = P.Fulfillment_ID
        WHERE F.Fulfillment_ID = p_fulfillment_id
    ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Pickup fulfillment does not exist';
    END IF;

    START TRANSACTION;

    SELECT Hamper_ID
    INTO v_hamper_id
    FROM FULFILLMENT
    WHERE Fulfillment_ID = p_fulfillment_id;

    -- A successful attempt is final; otherwise the hamper could be un-fulfilled
    -- and a second attempt could succeed.
    IF p_status <> 'Succeeded' AND EXISTS (
        SELECT 1
        FROM FULFILLMENT
        WHERE Fulfillment_ID = p_fulfillment_id
            AND Status = 'Succeeded'
    ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Succeeded pickup cannot be changed';
    END IF;

    -- If marking pickup as successful, check whether hamper is already marked as 'Successful' in db
    IF p_status = 'Succeeded' THEN
        IF EXISTS (
            SELECT 1 
            FROM FULFILLMENT 
            WHERE Hamper_ID = v_hamper_id
                AND Status = 'Succeeded'
                AND Fulfillment_ID <> p_fulfillment_id -- '<>'' is ' not equal to != '
                -- Exclude current fulfillment attempt, and check whether the same hamper exists in fulfillment table with status 'Succeeded'
            ) THEN
                SIGNAL SQLSTATE '45000'
                    SET MESSAGE_TEXT = 'Hamper already fulfilled successfully';
        END IF;
    END IF;

      
    
    UPDATE FULFILLMENT
    SET Status = p_status
    WHERE Fulfillment_ID = p_fulfillment_id;

    COMMIT;
END $$

CREATE PROCEDURE sp_record_delivery(
    IN p_fulfillment_id INT,
    IN p_status VARCHAR(50),
    IN p_arrival_time TIME
)
BEGIN
    DECLARE v_hamper_id INT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    -- Validate Status before any write; 'Scheduled' is not a recorded outcome.
    IF p_status IS NULL OR p_status NOT IN ('Succeeded', 'Failed') THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Invalid delivery status';
    END IF;

    -- Check if Fulfillment_ID exists in DELIVERY Table
    IF NOT EXISTS (
        SELECT 1
        FROM DELIVERY
        WHERE Fulfillment_ID = p_fulfillment_id
    ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Fulfillment ID does not exist';
    END IF;

    START TRANSACTION;

    SELECT Hamper_ID
    INTO v_hamper_id
    FROM FULFILLMENT
    WHERE Fulfillment_ID = p_fulfillment_id;

    -- A successful attempt is final; otherwise the hamper could be un-fulfilled
    -- and a second attempt could succeed.
    IF p_status <> 'Succeeded' AND EXISTS (
        SELECT 1
        FROM FULFILLMENT
        WHERE Fulfillment_ID = p_fulfillment_id
            AND Status = 'Succeeded'
    ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Succeeded delivery cannot be changed';
    END IF;

    -- If marking delivery as successful, check whether hamper is already marked as 'Succeeded' in db
    IF p_status = 'Succeeded' THEN
        IF EXISTS (
            SELECT 1 
            FROM FULFILLMENT 
            WHERE Hamper_ID = v_hamper_id
                AND Status = 'Succeeded'
                AND Fulfillment_ID <> p_fulfillment_id -- '<>'' is ' not equal to != '
                -- Exclude current fulfillment attempt, and check whether the same hamper exists in fulfillment table with status 'Succeeded'
            ) THEN
                SIGNAL SQLSTATE '45000'
                    SET MESSAGE_TEXT = 'Hamper already fulfilled successfully';
        END IF;
    END IF;

    -- update delivery arrival time with given arrival time
    UPDATE DELIVERY
    SET Arrival_Time = p_arrival_time
    WHERE Fulfillment_ID = p_fulfillment_id;

    -- update fulfillment status with given status
    UPDATE FULFILLMENT
    SET Status = p_status
    WHERE Fulfillment_ID = p_fulfillment_id;

    COMMIT;
END $$


CREATE PROCEDURE sp_confirm_shift(
    IN p_volunteer_id INT,
    IN p_shift_id INT
)
BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    -- Check whether volunteer id is valid
    IF NOT EXISTS (
        SELECT 1
        FROM VOLUNTEER
        WHERE Volunteer_ID = p_volunteer_id
    ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Volunteer does not exist';
    END IF;

    -- Check whether shift id is valid
    IF NOT EXISTS (
        SELECT 1
        FROM SHIFT
        WHERE Shift_ID = p_shift_id
    ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Shift does not exist';
    END IF;

    START TRANSACTION;

    -- Check whether volunteer is already assigned to this same shift
    IF EXISTS (
        SELECT 1 FROM SIGN_UP
        WHERE Volunteer_ID = p_volunteer_id AND Shift_ID = p_shift_id
    ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Volunteer already assigned to this shift';
    END IF;

    INSERT INTO SIGN_UP (Volunteer_ID, Shift_ID)
    VALUES (p_volunteer_id, p_shift_id);

    COMMIT;

END $$


-- Returns all food items whose total quantity on hand is below the low-stock threshold.
CREATE PROCEDURE sp_low_stock()
BEGIN
    SELECT
        fi.Item_ID,
        fi.Item_Name,
        fi.Food_Category,
        fi.Low_Stock_Threshold,
        COALESCE(SUM(il.Quantity_On_Hand), 0) AS Quantity_On_Hand
    FROM FOOD_ITEM AS fi
    LEFT JOIN INVENTORY_LOT AS il
        ON il.Item_ID = fi.Item_ID
        AND (il.Lot_Status IS NULL OR il.Lot_Status <> 'Expired')
    GROUP BY fi.Item_ID, fi.Item_Name, fi.Food_Category, fi.Low_Stock_Threshold
    HAVING fi.Low_Stock_Threshold IS NOT NULL
       AND COALESCE(SUM(il.Quantity_On_Hand), 0) < fi.Low_Stock_Threshold;
END $$

DELIMITER ;


-- =============================================================================
-- 3. Events
-- Nightly job that marks lots expired. Needs event_scheduler = ON
-- (SHOW VARIABLES LIKE 'event_scheduler'; the default on MySQL 8.4+).
-- =============================================================================

DROP EVENT IF EXISTS ev_mark_expired_lots;

-- Runs every night at 00:15. UPDATE only; do not delete lots (Packed_From still
-- needs the identifying key).
CREATE EVENT ev_mark_expired_lots
ON SCHEDULE EVERY 1 DAY
STARTS (CURRENT_DATE + INTERVAL 1 DAY + INTERVAL 15 MINUTE)
DO
    UPDATE INVENTORY_LOT
    SET Lot_Status = 'Expired'
    WHERE Expiry_Date IS NOT NULL
      AND Expiry_Date < CURRENT_DATE
      AND (Lot_Status IS NULL OR Lot_Status <> 'Expired');

-- =============================================================================
-- 4. Seed data
-- Sample rows, parents first, then the example UPDATE and DELETE from
-- Progress Report 3. Every table was just recreated, so nothing is truncated.
-- PICKUP and DELIVERY never share a Fulfillment_ID.
-- =============================================================================

-- ----- independent entities -----
INSERT INTO DONOR (Donor_Name, Donor_Type, Email, Phone) VALUES
    ('Calgary Food Bank Partner', 'Organization', 'give@example.org', '4035550101'),
    ('Amina Khan', 'Individual', 'amina@example.com', '4035550102');

INSERT INTO STAFF (Staff_Name, Position, Email, Phone) VALUES
    ('Jordan Lee', 'Coordinator', 'jordan@fft.local', '4035550201'),
    ('Sam Patel', 'Warehouse', 'sam@fft.local', '4035550202');

INSERT INTO VOLUNTEER (Volunteer_Name, Start_Date, Email, Phone) VALUES
    ('Riley Chen', '2026-01-15', 'riley@example.com', '4035550301'),
    ('Morgan Diaz', '2026-03-01', 'morgan@example.com', '4035550302');

INSERT INTO HOUSEHOLD (Contact_Name, Phone, Email, Street, City, Postal_Code, Registration_Date, Duplicate_Flag, Household_Size) VALUES
    ('Taylor Nguyen', '4035550401', 'taylor@example.com', '12 Centre St', 'Calgary', 'T2E2R2', '2026-02-01', FALSE, 4),
    ('Chris Walsh', '4035550402', 'chris@example.com', '88 4 Ave SW', 'Calgary', 'T2P0H5', '2026-04-10', FALSE, 2);

INSERT INTO FOOD_ITEM (Item_Name, Food_Category, Storage_Type, Low_Stock_Threshold) VALUES
    ('2% Milk 2L', 'Dairy', 'Cooler', 10),
    ('Brown Rice 1kg', 'Grain', 'Dry', 8),
    ('Canned Beans', 'Protein', 'Dry', 12),
    ('Apple Juice 1L', 'Beverage', 'Dry', NULL);

INSERT INTO STORAGE_LOCATION (Location_Name, Storage_Type) VALUES
    ('Cooler A', 'Cooler'),
    ('Dry Shelf 1', 'Dry');

INSERT INTO DIETARY_NEED (Need_Name, Need_Type) VALUES
    ('Halal', 'Religion'),
    ('Gluten-free', 'Allergy'),
    ('Dairy-free', 'Allergy');

-- ----- 1:N and M:N -----
INSERT INTO DONATION (Date_Received, Donation_Type, Fund_Amount, Donor_ID, Staff_ID) VALUES
    ('2026-10-01', 'Food', NULL, 1, 1),
    ('2026-10-15', 'Funds', 250.00, 2, 1),
    ('2026-11-05', 'Food', NULL, 1, 1);

INSERT INTO REQUIRES (Household_ID, Need_Name) VALUES
    (1, 'Halal'),
    (1, 'Gluten-free'),
    (2, 'Dairy-free');

INSERT INTO TAGGED_AS (Item_ID, Need_Name) VALUES
    (2, 'Halal'),
    (2, 'Gluten-free'),
    (3, 'Halal'),
    (4, 'Dairy-free');

INSERT INTO VOLUNTEER_SKILL (Volunteer_ID, Skill) VALUES
    (1, 'Driving'),
    (1, 'Sorting'),
    (2, 'Customer service');

INSERT INTO SHIFT (Shift_Date, Start_Time, End_Time, Duty, Staff_ID) VALUES
    ('2026-11-14', '09:00:00', '13:00:00', 'Warehouse sort', 2),
    ('2026-11-15', '13:00:00', '17:00:00', 'Hamper pack', 1);

INSERT INTO SIGN_UP (Volunteer_ID, Shift_ID) VALUES
    (1, 1),
    (2, 1),
    (2, 2);

-- Weak entity lots: line numbers are 1, 2 under donation 1
INSERT INTO INVENTORY_LOT (Donation_ID, Lot_Line_No, Quantity_On_Hand, Expiry_Date, Lot_Status, Item_ID, Location_ID) VALUES
    (1, 1, 24, '2026-12-01', 'Available', 1, 1),
    (1, 2, 40, '2027-06-01', 'Available', 2, 2),
    (1, 3, 30, '2027-01-15', 'Available', 3, 2),
    (3, 1, 1, NULL, 'Available', 4, 2);

INSERT INTO HAMPER (Build_Date, Household_ID, Staff_ID) VALUES
    ('2026-11-10', 1, 1),
    ('2026-11-11', 2, 2);

-- Each seeded hamper contains only lots that satisfy its household's dietary needs.
INSERT INTO PACKED_FROM (Hamper_ID, Donation_ID, Lot_Line_No, Quantity_Taken) VALUES
    (1, 1, 2, 2),
    (2, 3, 1, 1);

INSERT INTO FULFILLMENT (Status, Scheduled_Date, Hamper_ID) VALUES
    ('Scheduled', '2026-11-16', 1),
    ('Scheduled', '2026-11-17', 2);

-- Fulfillment 1 = pickup, fulfillment 2 = delivery (disjoint)
INSERT INTO PICKUP (Fulfillment_ID, Pickup_Time, Collector_Type, Proxy_Name) VALUES
    (1, '14:00:00', 'Household', NULL);

INSERT INTO DELIVERY (Fulfillment_ID, Departure_Time, Arrival_Time, Driver_Staff_ID, Driver_Volunteer_ID) VALUES
    (2, '09:30:00', NULL, NULL, 1);

-- ----- example UPDATE (PR3: include update/delete, not only CREATE TABLE) -----
-- Record that hamper 2 used the last apple juice.
UPDATE INVENTORY_LOT
SET Quantity_On_Hand = Quantity_On_Hand - 1,
    Lot_Status = 'Depleted'
WHERE Donation_ID = 3 AND Lot_Line_No = 1;

UPDATE FULFILLMENT
SET Status = 'Succeeded'
WHERE Fulfillment_ID = 1;

-- ----- example DELETE -----
-- Remove a volunteer from one shift; the other SIGN_UP rows stay.
DELETE FROM SIGN_UP
WHERE Volunteer_ID = 2 AND Shift_ID = 2;
