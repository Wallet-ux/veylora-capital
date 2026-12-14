begin;
insert into asset_classes values (1,'Equities'),(2,'ETFs'),(3,'Real estate'),(4,'Metals'),(5,'Bonds');
insert into investment_plans(id,name,minimum,objective,risk,horizon,fee_bps,projection_bps) values
(1,'Essential',30000,'A diversified first step with a focus on stability.',2,3,30,350),
(2,'Foundation',35000,'Balance income and long-term growth.',2,4,33,350),
(3,'Momentum',40000,'Build global exposure through equities and ETFs.',3,5,36,450),
(4,'Growth',50000,'Seek long-term growth across developed markets.',4,7,39,550),
(5,'Strategic',100000,'Balance global shares with property and bonds.',3,5,42,450),
(6,'Premier',200000,'Diversify across regions and real assets.',4,7,45,550),
(7,'Capital',500000,'Emphasize income and capital preservation.',2,4,48,350),
(8,'Prestige',1000000,'Pursue growth with higher equity exposure.',5,9,51,650),
(9,'Signature',2500000,'Combine capital growth with a bond allocation.',3,6,54,450),
(10,'Private Reserve',5000000,'Prioritize stability over the long term.',2,5,57,350);
insert into portfolio_allocations values (1,1,15),(1,2,15),(1,3,10),(1,4,10),(1,5,50),(2,1,20),(2,2,20),(2,3,10),(2,4,10),(2,5,40),(3,1,28),(3,2,25),(3,3,12),(3,4,10),(3,5,25),(4,1,38),(4,2,27),(4,3,12),(4,4,8),(4,5,15),(5,1,24),(5,2,23),(5,3,18),(5,4,10),(5,5,25),(6,1,32),(6,2,25),(6,3,18),(6,4,10),(6,5,15),(7,1,14),(7,2,16),(7,3,12),(7,4,8),(7,5,50),(8,1,40),(8,2,30),(8,3,12),(8,4,8),(8,5,10),(9,1,30),(9,2,22),(9,3,12),(9,4,11),(9,5,25),(10,1,12),(10,2,15),(10,3,10),(10,4,13),(10,5,50);
insert into eligibility select id,unnest(string_to_array('US GB AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS NO LI CH',' ')) from investment_plans;
-- Deterministic illustrative unit values in 1/10000 USD. Isolated from all market feeds.
insert into portfolio_valuations select id,current_date-d,round(100000*(1+(365-d)*risk/10000.0+0.018*sin(d/16.0+id)+0.007*cos(d/3.0)+0.004*sin(d*1.7)))::int,'simulation' from investment_plans cross join generate_series(0,365) d;
commit;
