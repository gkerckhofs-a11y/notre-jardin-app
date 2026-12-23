package be.leludificateur.lovegarden;

final class OfferPolicy {
    static boolean accepts(String plan,String basePlan,String offer,String currency,String period,long micros){
        if(!"EUR".equals(currency)||offer!=null||!basePlan.equals(plan))return false;
        return ("monthly".equals(plan)&&"P1M".equals(period)&&micros==3990000L)
            || ("annual".equals(plan)&&"P1Y".equals(period)&&micros==39990000L);
    }
}
